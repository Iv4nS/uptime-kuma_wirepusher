const NotificationProvider = require("./notification-provider");
const axios = require("axios");
const crypto = require("crypto");
const { DOWN, UP } = require("../../src/util");

class WirePusher extends NotificationProvider {
    name = "WirePusher";

    /**
     * @inheritdoc
     */
    async send(notification, msg, monitorJSON = null, heartbeatJSON = null) {
        const okMsg = "Sent Successfully.";
        const url = "https://wirepusher.com/send";

        const ids = WirePusher.parseIds(notification.wirepusherID);
        if (ids.length === 0) {
            this.throwGeneralAxiosError("Invalid WirePusher ID");
        }

        let title = "Uptime Kuma";
        if (monitorJSON && heartbeatJSON) {
            if (heartbeatJSON.status === DOWN) {
                title = `Uptime Kuma: ${monitorJSON.name} is down`;
            } else if (heartbeatJSON.status === UP) {
                title = `Uptime Kuma: ${monitorJSON.name} is up`;
            }
        }

        let message = msg;
        const data = new URLSearchParams();
        data.append("id", ids.join(","));

        if (notification.wirepusherType) {
            data.append("type", notification.wirepusherType.trim());
        }

        // Only a DOWN alert is an emergency; recoveries and tests never set off the alarm
        if (notification.wirepusherEmergency && heartbeatJSON && heartbeatJSON.status === DOWN) {
            data.append("priority", "emergency");
        }

        if (notification.wirepusherPassword) {
            const iv = crypto.randomBytes(16);
            data.append("iv", iv.toString("hex"));
            title = WirePusher.encrypt(title, notification.wirepusherPassword, iv);
            message = WirePusher.encrypt(message, notification.wirepusherPassword, iv);
        }

        data.append("title", title);
        data.append("message", message);

        try {
            let config = this.getAxiosConfigWithProxy({});
            const result = await axios.post(url, data, config);
            const results = (result.data && result.data.results) || {};
            const failed = ids.filter((id) => results[id] !== "success");
            if (failed.length > 0) {
                this.throwGeneralAxiosError(
                    `WirePusher did not deliver to ${failed.length} of ${ids.length} ID(s): ` +
                        failed.map((id) => results[id] || "no result").join(", ")
                );
            }
            return okMsg;
        } catch (error) {
            this.throwGeneralAxiosError(error);
        }
    }

    /**
     * Valid IDs from the comma separated setting (the API takes at most 5)
     * @param {string} raw IDs as entered
     * @returns {string[]} valid IDs
     */
    static parseIds(raw) {
        if (!raw) {
            return [];
        }
        const ids = String(raw)
            .split(/[\s,]+/)
            .filter((id) => /^[a-z0-9]{4,32}$/i.test(id));
        return [...new Set(ids)].slice(0, 5);
    }

    /**
     * Encrypts like the WirePusher app expects: AES-128-CBC, key = first 32 hex characters of
     * SHA-1(password), base64 with '-', '.', '_' in place of '+', '/', '='
     * @param {string} text plain text
     * @param {string} password the password set on the type in the app
     * @param {Buffer} iv 16 random bytes, sent as hex
     * @returns {string} encrypted text
     */
    static encrypt(text, password, iv) {
        const key = Buffer.from(
            crypto.createHash("sha1").update(password, "utf8").digest("hex").substring(0, 32),
            "hex"
        );
        const cipher = crypto.createCipheriv("aes-128-cbc", key, iv);
        const encrypted = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]).toString("base64");
        return encrypted.replace(/[+/=]/g, (c) => ({ "+": "-", "/": ".", "=": "_" })[c]);
    }
}

module.exports = WirePusher;
