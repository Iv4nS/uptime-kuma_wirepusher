<template>
    <div class="mb-3">
        <label for="wirepusher-id" class="form-label">{{ $t("WirePusher ID") }}</label>
        <HiddenInput
            id="wirepusher-id"
            v-model="$parent.notification.wirepusherID"
            :required="true"
            autocomplete="new-password"
        ></HiddenInput>
        <div class="form-text">{{ $t("wirepusherIDDescription") }}</div>
    </div>
    <div class="mb-3">
        <label for="wirepusher-type" class="form-label">{{ $t("WirePusher Type") }}</label>
        <input id="wirepusher-type" v-model="$parent.notification.wirepusherType" type="text" class="form-control" />
        <div class="form-text">{{ $t("wirepusherTypeDescription") }}</div>
    </div>
    <div class="mb-3">
        <div class="form-check form-switch">
            <input
                id="wirepusher-emergency"
                v-model="$parent.notification.wirepusherEmergency"
                type="checkbox"
                class="form-check-input"
            />
            <label for="wirepusher-emergency" class="form-check-label">{{ $t("wirepusherEmergency") }}</label>
        </div>
        <div class="form-text">{{ $t("wirepusherEmergencyDescription") }}</div>
    </div>
    <div class="mb-3">
        <label for="wirepusher-password" class="form-label">{{ $t("WirePusher Encryption Password") }}</label>
        <HiddenInput
            id="wirepusher-password"
            v-model="$parent.notification.wirepusherPassword"
            :required="false"
            autocomplete="new-password"
        ></HiddenInput>
        <div class="form-text">{{ $t("wirepusherPasswordDescription") }}</div>
    </div>

    <i18n-t tag="p" keypath="More info on:" style="margin-top: 8px">
        <a href="https://wirepusher.com/" rel="noopener noreferrer" target="_blank">https://wirepusher.com/</a>
    </i18n-t>
</template>

<script>
import HiddenInput from "../HiddenInput.vue";
export default {
    components: {
        HiddenInput,
    },
};
</script>
