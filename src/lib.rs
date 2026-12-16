use serde::{Deserialize, Serialize};
use std::sync::{Arc, Mutex};
use yuai::protocol::{Route, StreamDeliveryOp, Target};
use yuai::{Bundle, Vm};
use yuai_bridge::{BridgeRequest, BridgeResponse, HandoffEnvelope, HandoffMode, StreamHub};
use yuai_target_htmx::{handle_htmx_event, render_htmx_fragment, HtmxConfig, HtmxEventRequest};

pub const APP_SOURCE: &str = include_str!("../app/main.yuai");

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Task {
    pub id: String,
    pub title: String,
    pub done: bool,
}

#[derive(Clone)]
pub struct ShowcaseBackend {
    pub bundle: Bundle,
    pub secret: Vec<u8>,
    pub tasks: Arc<Mutex<Vec<Task>>>,
    pub hub: StreamHub,
}

impl ShowcaseBackend {
    pub fn new(secret: impl Into<Vec<u8>>) -> Self {
        let bundle = yuai::compile(APP_SOURCE).expect("compile showcase app/main.yuai");
        let initial = vec![
            Task {
                id: "1".into(),
                title: "Ship Yuai".into(),
                done: false,
            },
            Task {
                id: "2".into(),
                title: "Unify signals".into(),
                done: true,
            },
        ];
        Self {
            bundle,
            secret: secret.into(),
            tasks: Arc::new(Mutex::new(initial)),
            hub: StreamHub::new(),
        }
    }

    pub fn handle_bridge_request(&self, req: &BridgeRequest) -> Option<BridgeResponse> {
        match req {
            BridgeRequest::Subscribe {
                demand_id,
                source,
                query,
                ..
            }
            | BridgeRequest::Refresh {
                demand_id,
                source,
                query,
                ..
            } if source == "Board" && query == "tasks" => {
                let list = self.tasks.lock().unwrap().clone();
                Some(BridgeResponse::DataResult {
                    demand_id: demand_id.clone(),
                    ok: true,
                    value: serde_json::to_value(list).unwrap(),
                })
            }
            BridgeRequest::Command {
                command_id,
                source,
                command,
                args,
            } if source == "Board" && command == "add" => {
                let title = args
                    .get("title")
                    .and_then(|v| v.as_str())
                    .unwrap_or("Untitled")
                    .to_string();
                let mut list = self.tasks.lock().unwrap();
                let task = Task {
                    id: (list.len() + 1).to_string(),
                    title,
                    done: false,
                };
                list.push(task.clone());
                Some(BridgeResponse::CommandResult {
                    command_id: *command_id,
                    ok: true,
                    value: serde_json::to_value(task).unwrap(),
                })
            }
            BridgeRequest::Command {
                command_id,
                source,
                command,
                args,
            } if source == "Board" && command == "toggle" => {
                let id = args
                    .get("id")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string();
                let mut list = self.tasks.lock().unwrap();
                if let Some(t) = list.iter_mut().find(|t| t.id == id) {
                    t.done = !t.done;
                    Some(BridgeResponse::CommandResult {
                        command_id: *command_id,
                        ok: true,
                        value: serde_json::to_value(t.clone()).unwrap(),
                    })
                } else {
                    Some(BridgeResponse::CommandResult {
                        command_id: *command_id,
                        ok: false,
                        value: serde_json::json!("task not found"),
                    })
                }
            }
            _ => None,
        }
    }

    pub fn mount_warm_vm(&self, target: Target) -> Vm {
        let (mut vm, batch) = Vm::init_with_target(self.bundle.clone(), Route::default(), target);
        for req in BridgeRequest::from_output_batch(&batch) {
            if let Some(resp) = self.handle_bridge_request(&req) {
                if let Some(ev) = resp.to_input_event() {
                    let _ = vm.dispatch(ev);
                }
            }
        }
        vm
    }

    pub fn handoff_for_target(&self, target: Target) -> Result<(Vm, HandoffEnvelope), String> {
        let vm = self.mount_warm_vm(target);
        let env = HandoffEnvelope::from_vm(
            &vm,
            &self.secret,
            "/assets/app.ybc",
            "/_yuai/bridge",
            HandoffMode::Hydrate,
        )?;
        Ok((vm, env))
    }

    pub fn render_web_ssr(&self) -> Result<(String, HandoffEnvelope), String> {
        let (vm, env) = self.handoff_for_target(Target::web_desktop())?;
        let html = env.render_ssr_document(&self.bundle, &vm.rendered);
        Ok((html, env))
    }

    pub fn render_htmx(&self, cfg: &HtmxConfig) -> Result<(String, HandoffEnvelope, Vm), String> {
        let (vm, env) = self.handoff_for_target(Target::web_desktop())?;
        let html = render_htmx_fragment(&self.bundle, &vm, &self.secret, cfg)?;
        Ok((html, env, vm))
    }

    pub fn handle_htmx(&self, req: &HtmxEventRequest, cfg: &HtmxConfig) -> Result<String, String> {
        handle_htmx_event(self.bundle.clone(), &self.secret, req, cfg, |br| {
            self.handle_bridge_request(br)
        })
    }

    pub fn push_pulse(&self, demand_id: &str, kind: &str) -> usize {
        self.hub.push_stream_delta(
            demand_id,
            StreamDeliveryOp::Append,
            serde_json::json!({ "kind": kind }),
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use yuai::html;
    use yuai::protocol::{InputEvent, RenderedNode};
    use yuai::test_runner::run_bundle_tests;
    use yuai::tui;
    use yuai::value::Value;
    use yuai_target_ratatui::bridge::BridgeSession;

    fn find_all_tag_ids(nodes: &[RenderedNode], target: &str) -> Vec<u32> {
        let mut out = Vec::new();
        for n in nodes {
            if let RenderedNode::Element {
                id, tag, children, ..
            } = n
            {
                if tag == target {
                    out.push(*id);
                }
                out.extend(find_all_tag_ids(children, target));
            }
        }
        out
    }

    #[test]
    fn inline_yuai_component_tests_pass() {
        let backend = ShowcaseBackend::new(b"showcase-secret");
        let results = run_bundle_tests(&backend.bundle);
        assert_eq!(results.len(), 1);
        assert!(results[0].passed, "{:?}", results[0]);
    }

    #[test]
    fn same_bundle_runs_web_ssr_handoff_htmx_and_ratatui_tui_with_live_stream() {
        let backend = ShowcaseBackend::new(b"showcase-secret");

        // 1. Web SSR -> Client VM handoff + bind={draft} + remote add command
        let (ssr_html, web_env) = backend.render_web_ssr().expect("web ssr");
        assert!(ssr_html.contains("Yuai Board (Wide)"));
        assert!(ssr_html.contains("[ ] Ship Yuai"));
        assert!(ssr_html.contains("application/yuai-handoff+json"));

        let mut web_client = web_env
            .restore_vm_client(backend.bundle.clone())
            .expect("web client hydrate");
        let input_id = find_all_tag_ids(&web_client.rendered, "Input")[0];
        let add_btn = find_all_tag_ids(&web_client.rendered, "Button")[0];

        // Local bind={draft} input runs with ZERO bridge requests
        let local_batch = web_client.dispatch(InputEvent::UserEvent {
            node_id: input_id,
            event: "input".into(),
            payload: Value::String("Demo TUI".into()),
        });
        assert!(BridgeRequest::from_output_batch(&local_batch).is_empty());

        // Clicking Add triggers Board.add -> invalidates Board.tasks -> refreshes
        let mut batch = web_client.dispatch(InputEvent::UserEvent {
            node_id: add_btn,
            event: "click".into(),
            payload: Value::Null,
        });
        for _ in 0..4 {
            let reqs = BridgeRequest::from_output_batch(&batch);
            if reqs.is_empty() {
                break;
            }
            let mut next = yuai::protocol::OutputBatch::default();
            for req in &reqs {
                if let Some(resp) = backend.handle_bridge_request(req) {
                    if let Some(ev) = resp.to_input_event() {
                        let b = web_client.dispatch(ev);
                        next.demands.extend(b.demands);
                        next.commands.extend(b.commands);
                    }
                }
            }
            batch = next;
        }
        assert!(html::render_nodes_html(&web_client.rendered).contains("[ ] Demo TUI"));

        // 2. htmx stateless adapter toggles task #1 from the same backend
        let htmx_cfg = HtmxConfig {
            event_url: "/_yuai/htmx".into(),
            root_id: "board".into(),
            include_css: false,
        };
        let (htmx_html, htmx_env, htmx_vm) = backend.render_htmx(&htmx_cfg).expect("htmx render");
        assert!(htmx_html.contains("hx-post=\"/_yuai/htmx\""));
        assert!(htmx_html.contains("[ ] Demo TUI"));
        let btns = find_all_tag_ids(&htmx_vm.rendered, "Button");
        // Buttons: Add (0), All (1), Active (2), Done (3), Task 1 (4)
        let toggle_req = HtmxEventRequest {
            node_id: btns[4],
            event: "click".into(),
            snapshot: htmx_env.snapshot,
            payload: serde_json::Value::Null,
        };
        let htmx_next = backend.handle_htmx(&toggle_req, &htmx_cfg).expect("htmx toggle");
        assert!(htmx_next.contains("[x] Ship Yuai"), "{htmx_next}");

        // 3. Ratatui TUI client hydrates from HandoffEnvelope + receives live StreamHub pulse!
        let mut tui_target = Target::web_desktop();
        tui_target.port = "tui".into();
        tui_target.form = "terminal".into();
        let (tui_server_vm, tui_env) = backend.handoff_for_target(tui_target).expect("tui handoff");
        let pulse_demand = tui_server_vm
            .active_demands
            .keys()
            .find(|k| k.contains("pulse"))
            .cloned()
            .expect("pulse stream demand");

        let mut tui_session =
            BridgeSession::from_handoff(backend.bundle.clone(), &tui_env).expect("tui session");
        let tui_out0 = tui::render_tui(&backend.bundle, &tui_session.vm.rendered, false);
        assert!(tui_out0.contains("Yuai Board [TUI]"), "{tui_out0}");
        assert!(tui_out0.contains("[x] Ship Yuai"), "{tui_out0}");
        assert!(tui_out0.contains("Pulse: waiting"), "{tui_out0}");

        // StreamHub broadcasts live StreamDelta::Append -> SSE frame -> TUI BridgeSession!
        let (_cid, rx) = backend.hub.register_client();
        assert_eq!(backend.push_pulse(&pulse_demand, "heartbeat"), 1);
        let msg = rx.recv().expect("stream delta");
        assert!(msg.to_sse_frame().starts_with("event: yuai\ndata: "));
        let _ = tui_session.apply_bridge_response(&msg);

        let tui_out1 = tui::render_tui(&backend.bundle, &tui_session.vm.rendered, false);
        assert!(tui_out1.contains("Pulse events: 1"), "{tui_out1}");
    }
}
