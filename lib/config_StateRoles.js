'use strict';

const ROOT_OBJECT_SCHEMA = {
    _id:    { type: 'string' },
    type:   { type: 'string' },
    common: { type: 'object' },
    native: { type: 'object' },
    from:   { type: 'string',  optional: true },
    ts:     { type: 'number',  optional: true },
    acl:    { type: 'object',  optional: true },
    user:   { type: 'string',  optional: true },
    enums:  { type: 'object',  optional: true },
    ack:    { type: 'boolean', optional: true, stateOnly: true },
    val:    { optional: true, matchesCommonType: true, stateOnly: true },
    q:      { type: 'number',  optional: true, stateOnly: true },
    lc:     { type: 'number',  optional: true, stateOnly: true },
};

const ALLOWED_OBJECT_TYPES = new Set([
    'state',
    'channel',
    'device',
    'enum',
    'host',
    'adapter',
    'instance',
    'meta',
    'config',
    'script',
    'user',
    'group',
    'chart',
    'folder',
    'schedule',
    'design',
]);

const HIERARCHY_TYPES = new Set(['device', 'channel', 'state', 'folder']);

const VALID_STATE_TYPES = new Set([
    'array',
    'boolean',
    'file',
    'json',
    'mixed',
    'multistate',
    'number',
    'object',
    'string',
]);

// Keys are prefixed with "common." to reflect the actual object path being validated.
const STATE_SCHEMA = {
    'common.min':       { types: ['number'], onlyForTypes: ['number'] },
    'common.max':       { types: ['number'], onlyForTypes: ['number'] },
    'common.step':      { types: ['number'], onlyForTypes: ['number'] },
    'common.unit':      { types: ['string'] },
    'common.def':       { any: true, matchesCommonType: true },
    'common.defAck':    { types: ['boolean'] },
    'common.desc':      { i18n: true },
    'common.read':      { types: ['boolean'], required: true },
    'common.write':     { types: ['boolean'], required: true },
    'common.role':      { types: ['string'], required: true, role: true },
    'common.states':    { types: ['object'] },
    'common.workingID': { any: true },
    'common.custom':    { any: true },
    'common.type':      { types: ['string'], required: true },
    'common.name':      { required: true, i18n: true },
    'common.expert':    { types: ['boolean'] },
    'common.dontDelete':{ types: ['boolean'] },
    'common.color':     { types: ['string'] },
    'common.icon':      { types: ['string'] },
    'common.enums':     { types: ['array'] },
};

// ---------------------------------------------------------------------------
// STATE_ROLE_RULES is derived from the official ioBroker state-roles documentation:
//   https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/stateroles.md
//
// STATEROLES_DOC_COMMIT tracks the commit of stateroles.md these rules were last
// synchronized against. This makes it easy to diff the doc for later changes.
//
// NOTE: Whenever these rules are changed by Claude to match the documentation,
//       update STATEROLES_DOC_COMMIT to the doc commit the change is based on.
// ---------------------------------------------------------------------------
const STATEROLES_DOC_COMMIT = '3bee38fb14e880402558752618945e19e17f90e0'; // stateroles.md @ 2026-08-13

const STATE_ROLE_RULES = {
    'adapter.messagebox': {
        types: ['object'],
        write: true,
    },
    'adapter.wakeup': {
        types: ['boolean'],
        write: true,
    },
    button: {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.close': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.close.blind': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.close.tilt': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.fastforward': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.fastreverse': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.forward': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.home': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.long': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.mode.*': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.mode.auto': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.mode.manual': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.mode.silent': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.next': {},
    'button.open': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.open.blind': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.open.door': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.open.tilt': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.open.window': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.pause': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.play': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.press': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.prev': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.resume': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.reverse': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.start': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.stop': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.stop.blind': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.stop.tilt': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.volume.down': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    'button.volume.up': {
        types: ['boolean'],
        read: false,
        write: true,
    },
    chart: {},
    date: {
        types: ['string', 'number'],
        read: true,
    },
    'date.end': {},
    'date.forecast.0': {},
    'date.forecast.1': {},
    'date.start': {},
    'date.sunrise': {},
    'date.sunrise.forecast.0': {},
    'date.sunset': {},
    'date.sunset.forecast.0': {},
    dayofweek: {},
    'dayofweek.forecast.0': {},
    html: {
        types: ['string'],
        read: true,
    },
    icon: {
        types: ['string'],
    },
    indicator: {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'indicator.alarm': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'indicator.alarm.fire': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'indicator.alarm.flood': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'indicator.alarm.health': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'indicator.alarm.muted': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'indicator.alarm.secure': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'indicator.closed': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'indicator.connected': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'indicator.direction': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'indicator.error': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'indicator.lowbat': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'indicator.maintenance': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'indicator.maintenance.alarm': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'indicator.maintenance.filter': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'indicator.maintenance.lowbat': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'indicator.maintenance.unreach': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'indicator.maintenance.waste': {},
    'indicator.maintenance.water': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'indicator.opened': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'indicator.working': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'indicator.working.test': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'info.address': {
        types: ['string'],
        read: true,
        write: false,
    },
    'info.display': {
        types: ['string'],
        read: true,
        write: false,
    },
    'info.firmware': {
        types: ['string', 'number'],
        read: true,
        write: false,
    },
    'info.hardware': {
        types: ['string'],
        read: true,
        write: false,
    },
    'info.ip': {
        types: ['string'],
        read: true,
        write: false,
    },
    'info.mac': {
        types: ['string'],
        read: true,
        write: false,
    },
    'info.model': {
        types: ['string'],
        read: true,
        write: false,
    },
    'info.name': {
        types: ['string'],
        read: true,
    },
    'info.port': {
        types: ['number'],
        read: true,
        write: false,
    },
    'info.serial': {
        types: ['string'],
        read: true,
        write: false,
    },
    'info.standby': {
        read: true,
    },
    'info.status': {
        read: true,
    },
    json: {
        types: ['string', 'array', 'json'],
    },
    level: {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.bass': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.battery': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.battery.max': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.battery.min': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.blind': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.brightness': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.camera.position': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.color.blue': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.color.cie': {
        types: ['string'],
        read: true,
        write: true,
    },
    'level.color.green': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.color.hue': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.color.luminance': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.color.red': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.color.rgb': {
        types: ['string'],
        read: true,
        write: true,
    },
    'level.color.rgbw': {
        types: ['string'],
        read: true,
        write: true,
    },
    'level.color.saturation': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.color.temperature': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.color.white': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.current': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.current.max': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.current.min': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.curtain': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.default': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.dimmer': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.effect': {
        types: ['string'],
        read: true,
        write: true,
    },
    'level.fill': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.frequency': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.frequency.max': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.frequency.min': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.humidity': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.max': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.min': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.mode.airconditioner': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.mode.airflow': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.mode.cleanup': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.mode.fan': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.mode.swing': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.mode.thermostat': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.mode.vacuum': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.mode.work': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.open.tilt': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.pressure': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.pressure.max': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.pressure.min': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.pump': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.bass': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.battery': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.battery.max': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.battery.min': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.blind': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.brightness': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.color.blue': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.color.cie': {
        types: ['string'],
        read: true,
        write: true,
    },
    'level.setting.color.green': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.color.hue': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.color.luminance': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.color.red': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.color.rgb': {
        types: ['string'],
        read: true,
        write: true,
    },
    'level.setting.color.rgbw': {
        types: ['string'],
        read: true,
        write: true,
    },
    'level.setting.color.saturation': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.color.temperature': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.color.white': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.current': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.current.max': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.current.min': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.curtain': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.default': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.dimmer': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.effect': {
        types: ['string'],
        read: true,
        write: true,
    },
    'level.setting.fill': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.frequency': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.frequency.max': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.frequency.min': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.humidity': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.max': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.min': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.mode.airconditioner': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.mode.cleanup': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.mode.fan': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.mode.swing': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.mode.thermostat': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.mode.work': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.pressure': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.pressure.max': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.pressure.min': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.speed': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.temperature': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.tilt': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.timer': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.timer.sleep': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.treble': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.valve': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.voltage': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.voltage.max': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.voltage.min': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.volume': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.setting.volume.group': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.speed': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.temperature': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.temperature.cooling': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.temperature.heating': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.tilt': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.timer': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.timer.off': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.timer.sleep': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.treble': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.valve': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.voltage': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.voltage.max': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.voltage.min': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.volume': {
        types: ['number'],
        read: true,
        write: true,
    },
    'level.volume.group': {
        types: ['number'],
        read: true,
        write: true,
    },
    'link.camera': {
        types: ['string'],
    },
    list: {
        types: ['array'],
    },
    location: {},
    'media.add': {},
    'media.album': {},
    'media.artist': {},
    'media.bitrate': {},
    'media.broadcastDate': {
        types: ['string'],
    },
    'media.browser': {},
    'media.clear': {},
    'media.content': {},
    'media.cover': {},
    'media.cover.big': {},
    'media.cover.small': {},
    'media.date': {},
    'media.duration': {
        types: ['number'],
    },
    'media.duration.text': {},
    'media.elapsed': {
        types: ['number'],
    },
    'media.elapsed.text': {},
    'media.episode': {
        types: ['string'],
    },
    'media.genre': {},
    'media.input': {},
    'media.jump': {},
    'media.link': {},
    'media.mode.repeat': {
        types: ['number'],
    },
    'media.mode.shuffle': {
        types: ['boolean'],
    },
    'media.mute': {
        types: ['boolean'],
    },
    'media.mute.group': {
        types: ['boolean'],
    },
    'media.player.name': {
        types: ['string'],
    },
    'media.player.type': {
        types: ['string'],
    },
    'media.playid': {},
    'media.playlist': {},
    'media.season': {
        types: ['string'],
    },
    'media.seek': {
        types: ['number'],
    },
    'media.state': {},
    'media.title': {},
    'media.title.next': {},
    'media.track': {
        types: ['string'],
    },
    'media.tts': {},
    'media.url': {},
    'media.url.announcement': {},
    sensor: {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'sensor.alarm': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'sensor.alarm.co': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'sensor.alarm.fire': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'sensor.alarm.flood': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'sensor.alarm.power': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'sensor.alarm.secure': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'sensor.contact': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'sensor.door': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'sensor.light': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'sensor.lock': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'sensor.motion': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'sensor.noise': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'sensor.rain': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'sensor.switch': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    'sensor.window': {
        types: ['boolean'],
        read: true,
        write: false,
    },
    state: {},
    switch: {
        types: ['boolean'],
        read: true,
        write: true,
    },
    'switch.camera.autofocus': {
        types: ['boolean'],
        read: true,
        write: true,
    },
    'switch.camera.autowhitebalance': {
        types: ['boolean'],
        read: true,
        write: true,
    },
    'switch.camera.brightness': {
        types: ['boolean'],
        read: true,
        write: true,
    },
    'switch.camera.nightmode': {
        types: ['boolean'],
        read: true,
        write: true,
    },
    'switch.comfort': {
        types: ['boolean'],
        read: true,
        write: true,
    },
    'switch.enable': {
        types: ['boolean'],
        read: true,
        write: true,
    },
    'switch.gate': {
        types: ['boolean'],
        read: true,
        write: true,
    },
    'switch.light': {
        types: ['boolean'],
        read: true,
        write: true,
    },
    'switch.lock': {
        types: ['boolean'],
        read: true,
        write: true,
    },
    'switch.lock.door': {
        types: ['boolean'],
        read: true,
        write: true,
    },
    'switch.lock.window': {
        types: ['boolean'],
        read: true,
        write: true,
    },
    'switch.mode.*': {
        types: ['boolean'],
        read: true,
        write: true,
    },
    'switch.mode.auto': {
        types: ['boolean'],
        read: true,
        write: true,
    },
    'switch.mode.boost': {
        types: ['boolean'],
        read: true,
        write: true,
    },
    'switch.mode.color': {
        types: ['boolean'],
        read: true,
        write: true,
    },
    'switch.mode.manual': {
        types: ['boolean'],
        read: true,
        write: true,
    },
    'switch.mode.moonlight': {
        types: ['boolean'],
        read: true,
        write: true,
    },
    'switch.mode.party': {
        types: ['boolean'],
        read: true,
        write: true,
    },
    'switch.mode.silent': {
        types: ['boolean'],
        read: true,
        write: true,
    },
    'switch.mode.swing': {
        types: ['boolean'],
        read: true,
        write: true,
    },
    'switch.pause': {},
    'switch.power': {
        types: ['boolean'],
        read: true,
        write: true,
    },
    'switch.power.zone': {},
    'switch.pump': {
        types: ['boolean'],
        read: true,
        write: true,
    },
    'switch.setting': {},
    text: {
        types: ['string'],
    },
    'text.phone': {},
    'text.url': {
        types: ['string'],
    },
    'time.interval': {
        types: ['number'],
    },
    'time.span': {
        types: ['number'],
    },
    'time.sunrise': {},
    'time.sunset': {},
    'time.timeout': {
        types: ['number'],
    },
    url: {},
    'url.audio': {},
    'url.blank': {},
    'url.cam': {},
    'url.icon': {},
    'url.same': {},
    'vacuum.map.base64': {
        types: ['string'],
    },
    value: {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.airquality': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.battery': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.blind': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.blood.sugar': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.brightness': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.ch2o': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.ch2o.level': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.clouds': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.co': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.co.level': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.co2': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.co2.level': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.current': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.curtain': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.default': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.dimmer': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.direction': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.direction.max.wind': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.direction.min.wind': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.direction.wind': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.direction.wind.forecast.0': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.direction.wind.forecast.1': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.distance': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.distance.visibility': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.energy': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.energy.active': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.energy.consumed': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.energy.produced': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.energy.reactive': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.fill': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.filter': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.filter.carbon': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.flow': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.frequency': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.gate': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.gps': {
        types: ['string'],
        read: true,
        write: false,
    },
    'value.gps.accuracy': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.gps.elevation': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.gps.latitude': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.gps.longitude': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.gps.radius': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.health.bmi': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.health.bpm': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.health.calories': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.health.fat': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.health.steps': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.health.weight': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.humidity': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.humidity.absolute': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.humidity.forecast.0': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.humidity.max': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.humidity.max.forecast.0': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.humidity.min': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.humidity.relative': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.interval': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.lock': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.max': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.min': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.mode.airconditioner': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.mode.thermostat': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.no': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.no2': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.no2.level': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.o3': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.o3.level': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.open.tilt': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.pm1': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.pm1.level': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.pm10': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.pm10.level': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.pm25': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.pm25.level': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.position': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.power': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.power.active': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.power.consumed': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.power.consumption': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.power.produced': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.power.production': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.power.reactive': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.precipitation': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.precipitation.chance': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.precipitation.day.forecast.0': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.precipitation.forecast.0': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.precipitation.forecast.1': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.precipitation.hour': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.precipitation.night.forecast.0': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.precipitation.today': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.precipitation.type': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.pressure': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.pressure.forecast.0': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.pressure.forecast.1': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.pressure.tendency': {
        types: ['string'],
        read: true,
        write: false,
    },
    'value.progress': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.radiation': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.rain': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.rain.hour': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.rain.today': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.rn': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.rn.level': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.rssi': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.severity': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.snow': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.snow.hour': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.snow.today': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.snowline': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.so2': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.so2.level': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.speed': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.speed.max.wind': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.speed.min.wind': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.speed.wind': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.speed.wind.forecast.0': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.speed.wind.forecast.1': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.speed.wind.gust': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.state': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.sun.azimuth': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.sun.elevation': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.temperature': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.temperature.dewpoint': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.temperature.feelslike': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.temperature.feelslike.forecast.0': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.temperature.forecast.0': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.temperature.max': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.temperature.max.forecast.0': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.temperature.max.forecast.1': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.temperature.min': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.temperature.min.forecast.0': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.temperature.min.forecast.1': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.temperature.windchill': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.temperature.windchill.forecast.0': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.tilt': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.time': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.timer': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.tvoc': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.tvoc.level': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.usage.brush': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.usage.brush.side': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.usage.filter': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.usage.sensors': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.uv': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.vacuum.phase': {
        types: ['string'],
        read: true,
        write: false,
    },
    'value.valve': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.voltage': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.volume': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.volume.group': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.warning': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.waste': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.water': {
        types: ['number'],
        read: true,
        write: false,
    },
    'value.window': {
        types: ['number'],
        read: true,
        write: false,
    },
    'weather.chart.url': {},
    'weather.chart.url.forecast': {},
    'weather.direction.wind': {},
    'weather.direction.wind.forecast.0': {},
    'weather.html': {},
    'weather.icon': {},
    'weather.icon.forecast.0': {},
    'weather.icon.forecast.1': {},
    'weather.icon.name': {},
    'weather.icon.wind': {},
    'weather.icon.wind.forecast.0': {},
    'weather.json': {},
    'weather.state': {},
    'weather.state.forecast.0': {},
    'weather.state.forecast.1': {},
    'weather.title': {},
    'weather.title.forecast.0': {},
    'weather.title.short': {},
    'weather.type': {},
};

// ---------------------------------------------------------------------------
// DEPRECATED_STATE_ROLES lists the roles from the section "Deprecated role aliases"
// of stateroles.md (synchronized against ioBroker.docs commit 020a351549, 2026-12-04).
// The type detector still accepts them, but new adapters must not use them.
// These roles are intentionally NOT part of STATE_ROLE_RULES.
//
// Key  : deprecated role. A trailing "*" matches every role starting with the text before it.
// Value: replacement shown to the developer.
// ---------------------------------------------------------------------------
const DEPRECATED_STATE_ROLES = {
    // Buttons: the whole "action.*" namespace is an old spelling of "button.*"
    'action.open': 'button.open.blind',
    'action.close': 'button.close.blind',
    'action.*': 'the matching "button.*" role',

    // Sensors and alarms with a "state." prefix or without ".alarm"
    'state.window': 'sensor.window',
    'state.door': 'sensor.door',
    'state.fire': 'sensor.alarm.fire',
    'state.alarm.fire': 'sensor.alarm.fire',
    'sensor.fire': 'sensor.alarm.fire',
    'indicator.fire': 'sensor.alarm.fire',
    'state.flood': 'sensor.alarm.flood',
    'state.alarm.flood': 'sensor.alarm.flood',
    'sensor.flood': 'sensor.alarm.flood',
    'indicator.flood': 'sensor.alarm.flood',
    'state.co': 'sensor.alarm.co',
    'state.alarm.co': 'sensor.alarm.co',
    'sensor.co': 'sensor.alarm.co',
    motion: 'sensor.motion',
    'state.motion': 'sensor.motion',
    'state.light': 'sensor.light (read-only) or switch.light (read-write)',
    'state.active': 'sensor.switch',

    // Indicators
    'indicator.battery': 'indicator.maintenance.lowbat',
    'indicator.maintenance.battery': 'indicator.maintenance.lowbat',
    'indicator.unreach': 'indicator.maintenance.unreach',
    'indicator.reachable': 'indicator.maintenance.unreach with the inverted value (true = device is NOT reachable)',

    // Switches
    'switch.active': 'switch',
    'switch.party': 'switch.mode.party',
    'switch.boost': 'switch.mode.boost',
    'switch.autofocus': 'switch.camera.autofocus',
    'switch.autowhitebalance': 'switch.camera.autowhitebalance',
    'switch.brightness': 'switch.camera.brightness',
    'switch.nightmode': 'switch.camera.nightmode',

    // Levels and values
    'level.thermostat': 'level.mode.thermostat',
    'value.latitude': 'value.gps.latitude',
    'value.longitude': 'value.gps.longitude',
    'value.elevation': 'value.gps.elevation',
    'value.radius': 'value.gps.radius',
    'value.accuracy': 'value.gps.accuracy',
    'value.brush': 'value.usage.brush',
    'value.brush.side': 'value.usage.brush.side',
    'value.sensors': 'value.usage.sensors',

    // Media
    media: 'media.mute',
};

/**
 * Returns the replacement for a deprecated state role, or null if the role is not deprecated.
 * Exact entries win over wildcard entries (e.g. "action.open" over "action.*").
 *
 * @param {string} role - the role to look up, e.g. "indicator.reachable"
 * @returns {string|null} replacement text, or null
 */
function getDeprecatedRoleReplacement(role) {
    if (typeof role !== 'string') {
        return null;
    }
    if (Object.prototype.hasOwnProperty.call(DEPRECATED_STATE_ROLES, role)) {
        return DEPRECATED_STATE_ROLES[role];
    }
    for (const [pattern, replacement] of Object.entries(DEPRECATED_STATE_ROLES)) {
        if (pattern.endsWith('*') && role.startsWith(pattern.slice(0, -1))) {
            return replacement;
        }
    }
    return null;
}

module.exports = {
    DEPRECATED_STATE_ROLES,
    getDeprecatedRoleReplacement,
    STATEROLES_DOC_COMMIT,
    ROOT_OBJECT_SCHEMA,
    ALLOWED_OBJECT_TYPES,
    HIERARCHY_TYPES,
    VALID_STATE_TYPES,
    STATE_SCHEMA,
    STATE_ROLE_RULES,
};
