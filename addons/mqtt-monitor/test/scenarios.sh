#!/bin/bash
# usage: ./scenarios.sh <test-flow.json>   then: python3 check.py work/data/site_queue/mqtt-*.csv
. "$(dirname "$0")/run.sh"
kill_nr; stop_broker; rm -rf "$W/data" "$W/broker.log" "$W/nr.out" "$W/ud/".flows*; mkdir -p "$W/data"
cp "$1" "$W/ud/flows.json"; echo '{"ackDelayMs":0}' > "$W/ctl.json"
start_broker; start_nr; sleep 30                                   # A normal
stop_broker; sleep 30; start_broker; sleep 25                      # B broker down 30 s
echo '{"ackDelayMs":8000}' > "$W/ctl.json"; sleep 6; echo '{"ackDelayMs":0}' > "$W/ctl.json"; sleep 20      # C slow ack
echo '{"ackDelayMs":20000}' > "$W/ctl.json"; sleep 3; stop_broker; echo '{"ackDelayMs":0}' > "$W/ctl.json"; sleep 8; start_broker; sleep 25   # D in flight across disconnect
stop_broker; sleep 12; kill_nr; start_nr; sleep 12; start_broker; sleep 40   # E power cut while offline
kill_nr; stop_broker
