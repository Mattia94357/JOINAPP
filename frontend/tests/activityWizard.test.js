const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const ts = require('typescript');
const React = require('react');
const { create, act } = require('react-test-renderer');

global.__DEV__ = false;
const originalLoad = Module._load;
let token = 'auth-token';
let apiCalls = [];
let queries = [];
let geocodeFailure = false;
let deviceFailure;
let selectedPlace = { latitude: -31.95, longitude: 115.86 };
let regionFailure = false;
let submit = async () => ({ data: { id: 'new-plan' } });
let fetchFeed = async () => [];
let photo = { uri: 'file:///new-cover.jpg', base64: 'ZGF0YQ==' };
let width = 390;
let platform = 'web';
let hardwareBack;
let uuid = 0;
const alerts = [];
const windowListeners = new Map();
const previousWindow = global.window;
global.window = { addEventListener: (name, fn) => windowListeners.set(name, fn), removeEventListener: name => windowListeners.delete(name) };
class AnimationValue {
  setValue() {}
  stopAnimation() {}
  interpolate() { return 0; }
}
const Scroll = React.forwardRef((props, ref) => {
  React.useImperativeHandle(ref, () => ({ scrollTo() {} }));
  return React.createElement('ScrollView', props, props.children);
});
Module._load = function(name, parent, main) {
  if (name === 'react-native') return {
    View: 'View', Text: 'Text', TextInput: 'Input', TouchableOpacity: 'Button', Image: 'Image',
    ScrollView: Scroll, SafeAreaView: 'SafeAreaView', KeyboardAvoidingView: 'KeyboardAvoidingView',
    ActivityIndicator: 'Spinner', Modal: props => props.visible ? React.createElement('Modal', props, props.children) : null,
    Platform: { get OS() { return platform; } }, Alert: { alert: (...args) => alerts.push(args) },
    BackHandler: { addEventListener: (_event, callback) => { hardwareBack = callback; return { remove: () => { hardwareBack = undefined; } }; } },
    StyleSheet: { create: styles => styles, hairlineWidth: 1 }, useWindowDimensions: () => ({ width, height: 844 }),
    Animated: { Value: AnimationValue, View: 'AnimatedView', timing: () => ({ start() {}, stop() {} }) },
  };
  if (name === 'react-native-safe-area-context') return { SafeAreaView: 'SafeAreaView' };
  if (name === '@expo/vector-icons') return { Ionicons: () => null };
  if (name === 'expo-crypto') return { randomUUID: () => `draft-${++uuid}` };
  if (name === '@react-navigation/native') return { CommonActions: { setParams: params => ({ type: 'SET_PARAMS', payload: params }) }, useFocusEffect: callback => React.useEffect(callback, [callback]) };
  if (name === '../context/AuthContext') return { useAuth: () => ({ token, user: { id: 'me', name: 'Sam', savedActivities: [] }, updateUser: async () => {} }) };
  if (name === '../api') return {
    registerCurrentRegionRequest: async () => { if (regionFailure) throw new Error('region unavailable'); return { data: { latitude: -31.95, longitude: 115.86, radiusKm: 50 } }; },
    createActivityRequest: async (...args) => { apiCalls.push(args); return submit(...args); },
    fetchActivities: (...args) => fetchFeed(...args),
  };
  if (name === '../utils/mapConfig') return { geocodeActivityLocation: async query => { queries.push(query); if (geocodeFailure) throw new Error('Unable to resolve this activity location.'); return { latitude: -31.95, longitude: 115.86 }; } };
  if (name === '../utils/locationService') return { getCurrentJoinLocation: async () => ({ latitude: -31.95, longitude: 115.86 }), getCurrentJoinLocationResult: async () => deviceFailure ? ({ status: 'failure', reason: deviceFailure }) : ({ status: 'success', coordinate: { latitude: -31.95, longitude: 115.86 }, capturedAt: Date.now() }) };
  if (name === '../utils/safeError') return { reportFrontendError() {} };
  if (name === '../utils/mediaPermissions') return { chooseActivityPhotoSource: callback => callback('library'), pickActivityImage: async () => photo };
  if (name === '../components/ActivityLocationPicker') return { __esModule: true, default: props => React.createElement('Input', { accessibilityLabel: 'Location', value: props.value, onChangeText: value => { props.onChangeText(value); if (selectedPlace) props.onSelect({ label: value, name: '', ...selectedPlace }); } }) };
  if (name === '../components/SwipeDeck') return { __esModule: true, default: props => React.createElement('Deck', props) };
  if (name === '../components/ParticipantsModal') return { __esModule: true, default: () => null };
  if (name === '../components/BottomNavigation') return { __esModule: true, default: () => React.createElement('BottomNavigation'), BOTTOM_NAV_HEIGHT: 64 };
  return originalLoad.call(this, name, parent, main);
};
const compile = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, esModuleInterop: true, target: ts.ScriptTarget.ES2020 },
}).outputText, filename);
require.extensions['.tsx'] = compile;
require.extensions['.ts'] = compile;
const Wizard = require('../src/screens/CreateActivityScreen').default;
const Home = require('../src/screens/HomeScreen').default;
const ParticipantStepper = require('../src/components/ParticipantStepper').default;
const { ActivityDateSelector, ActivityTimeSelector, activityTimeOptions } = require('../src/components/ActivityDateTimeSelectors');
const { activityDisplayTitle, activityDateKey } = require('../src/utils/activityDraft');
const { resolveActivityImage } = require('../src/utils/activityAssets');
const futureDate = `${new Date().getFullYear() + 1}-10-20`;
const text = node => typeof node === 'string' ? node : (Array.isArray(node) ? node : node?.children || []).map(text).join('');
const button = (view, label) => view.root.findAllByType('Button').find(node => node.props.accessibilityLabel === label || text(node) === label);
const input = (view, label) => view.root.findAllByType('Input').find(node => node.props.accessibilityLabel === label);
const body = view => text(view.toJSON());
const flush = () => new Promise(resolve => setImmediate(resolve));
async function press(view, label) {
  const found = button(view, label);
  assert.ok(found, `button exists: ${label}`);
  assert.ok(!found.props.disabled, `button enabled: ${label}`);
  await act(async () => { await found.props.onPress(); });
}
async function fill(view, label, value) { await act(async () => label === 'Max participants' ? view.root.findByType(ParticipantStepper).props.onChange(value) : input(view, label).props.onChangeText(value)); }
function navigation() {
  const handlers = new Map(); const calls = [];
  return { calls, handlers, addListener: (event, callback) => { handlers.set(event, callback); return () => handlers.delete(event); },
    navigate: (...args) => calls.push(['navigate', ...args]), goBack: () => calls.push(['back']), canGoBack: () => true,
    dispatch: action => calls.push(['dispatch', action]), setParams() {} };
}
async function mount(Component = Wizard) {
  const nav = navigation(); let view;
  await act(async () => { view = create(React.createElement(Component, { navigation: nav, route: { params: {} } })); });
  return { view, nav };
}
async function unmount(view) { await act(async () => view.unmount()); }
async function dates(view, { date = futureDate, start = '10:30' } = {}) {
  await act(async () => {
    view.root.findByType(ActivityDateSelector).props.onChange(date);
    view.root.findAllByType(ActivityTimeSelector).find(node => node.props.label === 'Start time').props.onChange(start);
  });
}
const description = 'Meet for great coffee and relaxed conversation with new people.';
async function toPublish(view, { privatePlan = false } = {}) {
  await fill(view, 'Description', description); await press(view, 'Next');
  await fill(view, 'Location', 'Northbridge'); await dates(view); await press(view, 'Next');
  if (privatePlan) await press(view, 'Private activity'); await press(view, 'Next');
}
async function endTime(view, value) {
  await act(async () => view.root.findAllByType(ActivityTimeSelector).find(node => node.props.label === 'End time').props.onChange(value));
}

test('JOIN Explore and Create Activity behavior', async t => {
  t.after(() => { Module._load = originalLoad; global.window = previousWindow; });
  await t.test('genuine empty state has exact copy, no outer border, and CTA uses the existing route', async () => {
    fetchFeed = async () => [];
    const { view, nav } = await mount(Home);
    assert.match(body(view), /No activities yet/);
    assert.match(body(view), /Other people will be joining soon\./);
    assert.match(body(view), /Create an activity to get things started\./);
    assert.ok(!body(view).includes('Real activities will appear'));
    const empty = view.root.findByProps({ testID: 'explore-empty-state' });
    assert.equal(empty.props.style.borderWidth, undefined);
    assert.equal(empty.props.style.justifyContent, 'center');
    await press(view, 'Create activity'); assert.deepEqual(nav.calls.at(-1), ['navigate', 'CreateActivity']);
    assert.ok(button(view, 'Filter')); assert.equal(view.root.findAllByType('BottomNavigation').length, 1);
    await unmount(view);
  });
  await t.test('loading and API error do not display the genuine empty state or its CTA', async () => {
    let rejectFeed; fetchFeed = () => new Promise((_resolve, reject) => { rejectFeed = reject; });
    const { view } = await mount(Home);
    assert.equal(view.root.findAllByType('Spinner').length, 1); assert.equal(button(view, 'Create activity'), undefined);
    await act(async () => { rejectFeed(new Error('offline')); await flush(); });
    assert.match(body(view), /Activities unavailable/); assert.ok(button(view, 'Retry loading activities'));
    assert.equal(button(view, 'Create activity'), undefined); await unmount(view);
  });
  await t.test('filtered-empty stays distinct and Reset filters restores the existing feed', async () => {
    fetchFeed = async () => [{ id: 'food', title: 'Lunch', category: 'Food', startsAt: `${futureDate}T10:30:00Z`, viewerJoinStatus: 'none', participants: [] }];
    const { view } = await mount(Home);
    assert.equal(view.root.findAllByType('Deck').length, 1);
    await press(view, 'Wellness'); assert.match(body(view), /No activities match these filters/);
    assert.equal(button(view, 'Create activity'), undefined); assert.ok(!body(view).includes('Other people will be joining soon.'));
    await press(view, 'Reset filters'); assert.equal(view.root.findAllByType('Deck').length, 1); await unmount(view);
  });
  await t.test('four steps start with one description; Back preserves it and default today is not a dirty draft', async () => {
    const { view, nav } = await mount();
    assert.match(body(view), /What are we doing/); assert.match(body(view), /1 of 4/);
    assert.equal(button(view, 'Next').props.disabled, true); assert.equal(view.root.findAllByType('Input').length, 1);
    assert.equal(view.root.findAllByType('BottomNavigation').length, 0);
    await fill(view, 'Description', 'Short'); assert.equal(button(view, 'Next').props.disabled, true);
    await fill(view, 'Description', description); await press(view, 'Next');
    assert.equal(view.root.findByType(ActivityDateSelector).props.value, activityDateKey());
    assert.equal(view.root.findAllByType(ActivityTimeSelector).length, 1);
    await press(view, 'Back'); assert.equal(input(view, 'Description').props.value, description);
    assert.deepEqual(nav.calls, []); await unmount(view);
    const pristine = await mount(); await press(pristine.view, 'Cancel creation'); assert.deepEqual(pristine.nav.calls.at(-1), ['back']); await unmount(pristine.view);
  });
  await t.test('required-only publish needs no picture, category, custom title, notes, cost or end time', async () => {
    apiCalls = [];
    const { view, nav } = await mount(); await toPublish(view);
    assert.match(body(view), /4 of 4/); assert.match(body(view), /Would you like to add more details/);
    assert.ok(button(view, 'Add more details')); assert.ok(button(view, 'Publish activity'));
    assert.equal(input(view, 'Custom title'), undefined); assert.equal(button(view, 'Choose picture'), undefined);
    await press(view, 'Publish activity'); assert.equal(apiCalls.length, 1);
    const [payload, auth] = apiCalls[0];
    assert.equal(auth, 'auth-token'); assert.equal(payload.description, description);
    assert.equal(payload.title, activityDisplayTitle(description)); assert.equal(payload.category, 'Other');
    assert.equal(payload.maxAttendees, 8); assert.equal(payload.visibility, 'public'); assert.equal(payload.locationPrivacy, 'public'); assert.equal(payload.joinApproval, 'auto');
    assert.equal(payload.coverImageData, undefined); assert.equal(payload.endDate, undefined);
    assert.equal(payload.hostNote, ''); assert.equal(payload.cancellationPolicy, ''); assert.equal(payload.costType, 'Free'); assert.equal(payload.costAmount, 0); assert.equal(payload.ageGroup, 'any');
    assert.equal(payload.latitude, -31.95); assert.equal(payload.longitude, 115.86); assert.ok(payload.clientRequestId);
    assert.deepEqual(nav.calls.at(-1), ['navigate', 'Home']);
    let prevented = false; nav.handlers.get('beforeRemove')({ preventDefault: () => { prevented = true; } }); assert.equal(prevented, false);
    await unmount(view);
  });
  await t.test('display titles are deterministic bounded excerpts and custom titles override them', () => {
    assert.equal(activityDisplayTitle('  Coffee   and a walk by the river  '), 'Coffee and a walk by the river');
    assert.equal(activityDisplayTitle('one two three four five six seven eight nine'), 'one two three four five six seven eight');
    assert.equal(activityDisplayTitle('x'.repeat(150)), 'x'.repeat(60));
    assert.equal(activityDisplayTitle(description, '  My plan  '), 'My plan');
    assert.equal(activityDisplayTitle(description), activityDisplayTitle(description));
  });
  await t.test('location, future start time, half-hour intervals and participant limits are validated', async () => {
    const { view } = await mount(); await fill(view, 'Description', description); await press(view, 'Next');
    await dates(view); assert.equal(button(view, 'Next').props.disabled, true);
    // Typed text without a selected coordinate must not authorize a meeting point.
    selectedPlace = undefined;
    await fill(view, 'Location', 'Typed place');
    assert.equal(button(view, 'Next').props.disabled, true); selectedPlace = { latitude: -31.95, longitude: 115.86 };
    await fill(view, 'Location', 'Northbridge');
    await dates(view, { date: '2000-01-01' }); assert.equal(button(view, 'Next').props.disabled, true);
    await dates(view, { start: '10:15' }); assert.equal(button(view, 'Next').props.disabled, true);
    await dates(view, { date: '2027-02-30' }); assert.equal(button(view, 'Next').props.disabled, true);
    await dates(view); await press(view, 'Next');
    await fill(view, 'Max participants', '1'); assert.equal(button(view, 'Next').props.disabled, true);
    await fill(view, 'Max participants', '2.5'); assert.equal(button(view, 'Next').props.disabled, true);
    await fill(view, 'Max participants', '6'); await press(view, 'Private activity'); await press(view, 'Next');
    await press(view, 'Back'); assert.equal(view.root.findByType(ParticipantStepper).props.value, '6'); assert.equal(button(view, 'Private activity').props.accessibilityState.selected, true);
    await press(view, 'Back'); assert.equal(input(view, 'Location').props.value, 'Northbridge'); assert.equal(view.root.findByType(ActivityDateSelector).props.value, futureDate);
    await press(view, 'Today'); assert.equal(view.root.findByType(ActivityDateSelector).props.value, activityDateKey());
    await press(view, 'Tomorrow'); const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1); assert.equal(view.root.findByType(ActivityDateSelector).props.value, activityDateKey(tomorrow));
    await unmount(view);
  });
  await t.test('optional details preserve all settings and private publish semantics', async () => {
    apiCalls = []; const { view } = await mount(); await toPublish(view, { privatePlan: true }); await press(view, 'Add more details');
    await fill(view, 'Custom title', 'Coffee & conversation'); await press(view, 'Food');
    await fill(view, 'Venue name', 'Local cafe'); await fill(view, 'Meeting point', '12 Example St'); await endTime(view, '12:00');
    await press(view, 'Vibe'); await press(view, 'Creative'); await press(view, 'Done');
    await press(view, 'Intended age group'); await press(view, '25–34'); await press(view, 'Done');
    await press(view, 'Cost'); await press(view, 'Paid'); await fill(view, 'Cost in AUD', '15'); await press(view, 'Done');
    await press(view, 'Host note'); await fill(view, 'Host note', 'Meet at the door'); await press(view, 'Done');
    await press(view, 'Cancellation note'); await fill(view, 'Cancellation note', 'Weather dependent'); await press(view, 'Done');
    await press(view, 'Choose picture'); await press(view, 'Done with details');
    assert.match(body(view), /Coffee & conversation/); assert.ok(button(view, 'Publish activity'));
    await press(view, 'Add more details'); assert.equal(input(view, 'Custom title').props.value, 'Coffee & conversation'); assert.equal(input(view, 'Meeting point').props.value, '12 Example St'); await press(view, 'Done with details');
    await press(view, 'Publish activity');
    const payload = apiCalls[0][0];
    assert.equal(payload.title, 'Coffee & conversation'); assert.equal(payload.category, 'Food'); assert.equal(payload.venueName, 'Local cafe'); assert.equal(payload.exactAddress, '12 Example St');
    assert.equal(payload.endDate, new Date(`${futureDate}T12:00:00`).toISOString()); assert.equal(payload.date, new Date(`${futureDate}T10:30:00`).toISOString());
    assert.equal(payload.visibility, 'private'); assert.equal(payload.joinApproval, 'manual'); assert.equal(payload.locationPrivacy, 'private');
    assert.equal(payload.vibe, 'Creative'); assert.equal(payload.ageGroup, '25-34'); assert.equal(payload.currency, 'AUD'); assert.equal(payload.costAmount, 15);
    assert.equal(payload.hostNote, 'Meet at the door'); assert.equal(payload.cancellationPolicy, 'Weather dependent'); assert.equal(payload.coverImageData, 'data:image/jpeg;base64,ZGF0YQ=='); await unmount(view);
  });
  await t.test('invalid optional fields block publishing until corrected or cleared', async () => {
    const { view } = await mount(); await toPublish(view); await press(view, 'Add more details');
    await fill(view, 'Custom title', 'x'); assert.equal(button(view, 'Publish activity').props.disabled, true);
    await fill(view, 'Custom title', ''); await endTime(view, '10:00'); assert.match(body(view), /End time must be after/); assert.equal(button(view, 'Publish activity').props.disabled, true);
    await endTime(view, '12:15'); assert.equal(button(view, 'Publish activity').props.disabled, true);
    await endTime(view, ''); await press(view, 'Cost'); await press(view, 'Paid'); await press(view, 'Done'); assert.equal(button(view, 'Publish activity').props.disabled, true);
    await press(view, 'Cost'); await press(view, 'Free'); await press(view, 'Done'); assert.equal(button(view, 'Publish activity').props.disabled, false); await unmount(view);
  });
  await t.test('cover default, choose, change, remove and oversize rejection survive optional navigation', async () => {
    const { view } = await mount(); await toPublish(view); await press(view, 'Add more details');
    const preview = () => view.root.findByProps({ accessibilityLabel: 'Activity cover preview' });
    assert.equal(preview().props.source.uri, resolveActivityImage({ category: 'Other' }));
    await press(view, 'Food'); assert.equal(preview().props.source.uri, resolveActivityImage({ category: 'Food' }));
    await press(view, 'Choose picture'); assert.equal(preview().props.source.uri, photo.uri);
    photo = { uri: 'file:///changed.jpg', base64: 'bmV3' }; await press(view, 'Change picture'); assert.equal(preview().props.source.uri, photo.uri);
    await press(view, 'Back'); assert.match(body(view), /4 of 4/); await press(view, 'Add more details'); assert.equal(preview().props.source.uri, photo.uri);
    await press(view, 'Remove'); assert.equal(preview().props.source.uri, resolveActivityImage({ category: 'Food' }));
    photo = { uri: 'file:///too-big.jpg', base64: 'a'.repeat(6 * 1024 * 1024) }; await press(view, 'Choose picture'); assert.match(body(view), /4 MB or smaller/);
    assert.equal(preview().props.source.uri, resolveActivityImage({ category: 'Food' })); photo = { uri: 'file:///new-cover.jpg', base64: 'ZGF0YQ==' }; await unmount(view);
  });
  await t.test('compact summary edits each earlier step and returns directly to publishing', async () => {
    const { view } = await mount(); await toPublish(view);
    await press(view, 'Edit activity'); await fill(view, 'Description', 'A new description for a walk with neighbours.'); await press(view, 'Next'); assert.match(body(view), /4 of 4/);
    await press(view, 'Edit where and when'); await dates(view, { start: '11:00' }); await press(view, 'Next'); assert.match(body(view), /4 of 4/);
    await press(view, 'Edit participants'); await press(view, 'Increase participants'); await press(view, 'Private activity'); await press(view, 'Next');
    assert.match(body(view), /9 participants/); assert.match(body(view), /Private activity/); await unmount(view);
  });
  await t.test('failure keeps draft, same-payload retries reuse ID, and concurrent presses create once', async () => {
    apiCalls = []; let fail = true; submit = async () => { if (fail) throw new Error('offline'); return { data: { id: 'new-plan' } }; };
    const { view, nav } = await mount(); await toPublish(view); await press(view, 'Publish activity'); assert.match(body(view), /Could not post activity/); assert.deepEqual(nav.calls, []);
    fail = false; let finish; submit = () => new Promise(resolve => { finish = resolve; });
    const publish = button(view, 'Publish activity').props.onPress; let inFlight;
    await act(async () => { inFlight = publish(); await publish(); await flush(); });
    assert.equal(apiCalls.length, 2); assert.equal(button(view, 'Publish activity').props.disabled, true);
    assert.equal(apiCalls[0][0].clientRequestId, apiCalls[1][0].clientRequestId);
    await act(async () => { finish({ data: { id: 'new-plan' } }); await inFlight; });
    submit = async () => ({ data: { id: 'new-plan' } }); await unmount(view);
  });
  await t.test('changed payload after a failed publish receives a new idempotency key', async () => {
    apiCalls = []; submit = async () => { throw new Error('offline'); };
    const { view } = await mount(); await toPublish(view); await press(view, 'Publish activity');
    await press(view, 'Edit activity'); await fill(view, 'Description', 'Changed description for a relaxed neighbourhood walk.'); await press(view, 'Next'); await press(view, 'Publish activity');
    assert.notEqual(apiCalls[0][0].clientRequestId, apiCalls[1][0].clientRequestId); submit = async () => ({ data: { id: 'new-plan' } }); await unmount(view);
  });
  await t.test('fresh device failure, out-of-region meeting point and registration failure prevent creation', async () => {
    for (const scenario of ['timeout', 'outside', 'registration']) {
      apiCalls = []; const { view } = await mount();
      if (scenario === 'outside') selectedPlace = { latitude: 7.88, longitude: 98.39 };
      await toPublish(view);
      if (scenario === 'timeout') deviceFailure = 'timeout';
      if (scenario === 'registration') regionFailure = true;
      try {
        await press(view, 'Publish activity'); assert.equal(apiCalls.length, 0);
        assert.match(body(view), scenario === 'timeout' ? /timed out/ : scenario === 'outside' ? /Passport Mode/ : /Could not post activity/);
      } finally { deviceFailure = undefined; regionFailure = false; selectedPlace = { latitude: -31.95, longitude: 115.86 }; await unmount(view); }
    }
  });
  await t.test('selected coordinates publish without a late geocoding dependency', async () => {
    apiCalls = []; queries = []; const { view } = await mount(); await toPublish(view); geocodeFailure = true;
    try { await press(view, 'Publish activity'); assert.equal(apiCalls.length, 1); assert.deepEqual(queries, []); }
    finally { geocodeFailure = false; await unmount(view); }
  });
  await t.test('backend validation remains visible and missing authentication cannot publish', async () => {
    submit = async () => { throw { response: { data: { errors: [{ field: 'title', message: 'Check title.' }] } } }; };
    const { view } = await mount(); await toPublish(view); await press(view, 'Publish activity'); assert.match(body(view), /Check title/); await unmount(view);
    submit = async () => ({ data: { id: 'new-plan' } }); apiCalls = []; token = null;
    try { const unauth = await mount(); await toPublish(unauth.view); await press(unauth.view, 'Publish activity'); assert.equal(apiCalls.length, 0); assert.equal(alerts.at(-1)[0], 'Unauthorized'); await unmount(unauth.view); }
    finally { token = 'auth-token'; }
  });
  await t.test('publish revalidates a start time that expires on the final screen', async () => {
    apiCalls = []; const { view } = await mount(); await toPublish(view); const originalNow = Date.now;
    try { Date.now = () => new Date(`${futureDate}T11:00:00`).getTime(); await press(view, 'Publish activity'); assert.match(body(view), /Where and when/); assert.match(body(view), /must be in the future/); assert.equal(apiCalls.length, 0); }
    finally { Date.now = originalNow; await unmount(view); }
  });
  await t.test('Cancel and browser back preserve drafts until discard is confirmed', async () => {
    const { view, nav } = await mount(); await fill(view, 'Description', description); await press(view, 'Cancel creation'); assert.match(body(view), /Discard this draft/);
    await press(view, 'Keep editing'); assert.equal(input(view, 'Description').props.value, description);
    assert.ok(windowListeners.has('beforeunload')); let prevented = false; windowListeners.get('beforeunload')({ preventDefault: () => { prevented = true; } }); assert.equal(prevented, true);
    await press(view, 'Next'); await act(async () => nav.handlers.get('beforeRemove')({ preventDefault() {}, data: { action: { type: 'GO_BACK' } } })); assert.equal(input(view, 'Description').props.value, description);
    await act(async () => nav.handlers.get('beforeRemove')({ preventDefault() {}, data: { action: { type: 'GO_BACK' } } })); await press(view, 'Discard draft'); assert.deepEqual(nav.calls.at(-1), ['dispatch', { type: 'GO_BACK' }]); await unmount(view);
  });
  await t.test('Android back closes optional details before leaving final step and preserves draft', async () => {
    platform = 'android';
    try {
      const { view, nav } = await mount(); await toPublish(view); await press(view, 'Add more details'); await fill(view, 'Custom title', 'Android draft');
      await act(async () => { assert.equal(hardwareBack(), true); }); assert.match(body(view), /4 of 4/);
      await press(view, 'Add more details'); assert.equal(input(view, 'Custom title').props.value, 'Android draft'); await press(view, 'Done with details');
      await act(async () => hardwareBack()); assert.match(body(view), /3 of 4/); assert.deepEqual(nav.calls, []); await unmount(view); assert.equal(hardwareBack, undefined);
    } finally { platform = 'web'; }
  });
  await t.test('selectors dismiss without changes and participant stepper retains its floor', async () => {
    const { view } = await mount(); await toPublish(view); await press(view, 'Edit participants');
    await press(view, 'Increase participants'); assert.equal(view.root.findByType(ParticipantStepper).props.value, '9'); await press(view, 'Decrease participants');
    await fill(view, 'Max participants', '2'); assert.equal(button(view, 'Decrease participants').props.disabled, true); await press(view, 'Next');
    await press(view, 'Edit where and when'); await press(view, 'Choose activity date'); await press(view, 'Close'); assert.equal(view.root.findByType(ActivityDateSelector).props.value, futureDate);
    await press(view, 'Choose start time'); await press(view, 'Close'); assert.equal(view.root.findByType(ActivityTimeSelector).props.value, '10:30'); await press(view, 'Next');
    await press(view, 'Add more details'); await press(view, 'Vibe'); await press(view, 'Active'); await press(view, 'Close vibe selector'); await press(view, 'Vibe'); assert.equal(button(view, 'Laid-back').props.accessibilityState.checked, true); await press(view, 'Done'); await unmount(view);
    assert.equal(activityTimeOptions.length, 48); assert.equal(new Set(activityTimeOptions.map(option => option.value)).size, 48); assert.ok(activityTimeOptions.every(option => /^\d{2}:(00|30)$/.test(option.value)));
  });
  await t.test('wide layout retains the same focused four-step flow', async () => {
    width = 1440;
    try { const { view } = await mount(); assert.equal(view.root.findAllByType('Input').length, 1); await fill(view, 'Description', description); await press(view, 'Next'); assert.match(body(view), /2 of 4/); assert.equal(input(view, 'Custom title'), undefined); await unmount(view); }
    finally { width = 390; }
  });
});
