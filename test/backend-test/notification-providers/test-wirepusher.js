const { describe, test, beforeEach, afterEach, mock } = require("node:test");
const assert = require("node:assert");
const axios = require("axios");

const WirePusher = require("../../../server/notification-providers/wirepusher");
const { UP, DOWN } = require("../../../src/util");

describe("WirePusher notification provider", () => {
    let sent;
    let reply;

    beforeEach(() => {
        sent = [];
        reply = (ids) => ({ results: Object.fromEntries(ids.map((id) => [id, "success"])), errors: 0 });
        mock.method(axios, "post", async (url, data) => {
            sent.push({ url, data: Object.fromEntries(data) });
            return { status: 200, data: reply(data.get("id").split(",")) };
        });
    });

    afterEach(() => mock.restoreAll());

    const monitor = { id: 1, name: "Website", type: "http", url: "https://example.com" };
    const heartbeat = (status) => ({ monitorID: 1, status, msg: "msg", time: "2026-01-01 00:00:00.000" });

    test("sends a DOWN alert with the monitor name as title", async () => {
        const result = await new WirePusher().send(
            { wirepusherID: "abc12", wirepusherType: "Alerts" },
            "[Website] [🔴 Down] timeout",
            monitor,
            heartbeat(DOWN)
        );

        assert.strictEqual(result, "Sent Successfully.");
        assert.strictEqual(sent[0].url, "https://wirepusher.com/send");
        assert.deepStrictEqual(sent[0].data, {
            id: "abc12",
            type: "Alerts",
            title: "Uptime Kuma: Website is down",
            message: "[Website] [🔴 Down] timeout",
        });
    });

    test("only DOWN alerts are sent as emergencies, and retry/expire are never sent", async () => {
        const wp = new WirePusher();
        const notification = { wirepusherID: "abc12", wirepusherEmergency: true };
        await wp.send(notification, "down", monitor, heartbeat(DOWN));
        await wp.send(notification, "up", monitor, heartbeat(UP));
        await wp.send(notification, "Test");

        assert.deepStrictEqual(
            sent.map((s) => s.data.priority),
            ["emergency", undefined, undefined]
        );
        assert.ok(sent.every((s) => !("retry" in s.data) && !("expire" in s.data)));
        assert.strictEqual(sent[2].data.title, "Uptime Kuma");
    });

    test("sends to several IDs and fails when one is not delivered", async () => {
        reply = () => ({ results: { abc12: "success", def34: "not_registered" }, errors: 1 });
        await assert.rejects(
            new WirePusher().send({ wirepusherID: "abc12, def34" }, "msg"),
            /did not deliver to 1 of 2 ID\(s\): not_registered/
        );
        assert.strictEqual(sent[0].data.id, "abc12,def34");
    });

    test("rejects a missing or invalid ID without calling the API", async () => {
        await assert.rejects(new WirePusher().send({ wirepusherID: "no!" }, "msg"), /Invalid WirePusher ID/);
        assert.strictEqual(sent.length, 0);
    });

    test("parseIds keeps at most 5 valid, distinct IDs", () => {
        assert.deepStrictEqual(WirePusher.parseIds(" aaaa1,aaaa1 aaaa2,bad!,aaaa3,aaaa4,aaaa5,aaaa6"), [
            "aaaa1",
            "aaaa2",
            "aaaa3",
            "aaaa4",
            "aaaa5",
        ]);
    });

    test("encrypts like the WirePusher app (same result as openssl)", async () => {
        // printf "Door left open" | openssl aes-128-cbc -base64 -K "$(printf secret | shasum | cut -c1-32)" \
        //   -iv 000102030405060708090a0b0c0d0e0f | tr '+/=' '-._'
        const iv = Buffer.from("000102030405060708090a0b0c0d0e0f", "hex");
        assert.strictEqual(WirePusher.encrypt("Door left open", "secret", iv), "rZ9F6rZ4-V-4qOYi2hSWXA__");

        await new WirePusher().send({ wirepusherID: "abc12", wirepusherPassword: "secret" }, "Door left open");
        assert.match(sent[0].data.iv, /^[0-9a-f]{32}$/);
        assert.notStrictEqual(sent[0].data.message, "Door left open");
        assert.notStrictEqual(sent[0].data.title, "Uptime Kuma");
    });
});
