import { useEffect, useMemo, useRef, useState } from 'react';
import { domAnimation, LazyMotion, MotionConfig } from 'motion/react';
import * as m from 'motion/react-m';
import { transitionOrder, updateOrder, validateOrderEdit, validNextStates, writeOrders } from './orderStore.js';
import { validateProfile, writeProfile } from './profileStore.js';
import { loadBusinessData } from './businessData.js';
import { matchProductFromText, snapshotProduct, writeProducts } from './productStore.js';
import { createCustomer, findCustomerCandidates, matchCustomers, writeCustomers } from './customerStore.js';
import { paymentSummary, recordPayment, writePayments } from './paymentStore.js';
import { getCommandTarget, parseBusinessCommand, routeVoiceTranscript } from './voiceCommands.js';
import VoiceExperience from './VoiceExperience.jsx';
import WorkspaceModules from './WorkspaceModules.jsx';
import OrderDraft from './OrderDraft.jsx';
import { writeDataSchemaVersion } from './businessData.js';
import { rupeesToPaise } from './paymentStore.js';
import { extractAdvancePayment } from './advanceParser.js';
import { buildWhatsAppLink, createWhatsAppMessage, normalizeWhatsAppPhone } from './whatsapp.js';
import { createWorkspaceNavigation, filterOrdersForWorkspace, normalizeWorkspace, workspaceFromLocation } from './navigation.js';

const APP_NAME = import.meta.env.VITE_APP_NAME || 'BolOrder';
const localDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => localDate(new Date());
const offsetDate = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return localDate(d); };
const initialOrders = [
  { id: 'BO-1048', customer: 'Meera Shah', product: 'Terracotta planter set', quantity: 2, pickup: offsetDate(0), advance: 400, total: 1200, status: 'Confirmed', notes: 'Natural finish, set of three' },
  { id: 'BO-1047', customer: 'Arjun Nair', product: 'Linen kurta alteration', quantity: 1, pickup: offsetDate(0), advance: 0, total: 850, status: 'In progress', notes: 'Sleeves shortened' },
  { id: 'BO-1046', customer: 'Priya Menon', product: 'Mango cake · 1 kg', quantity: 1, pickup: offsetDate(1), advance: 500, total: 1600, status: 'Confirmed', notes: 'Less sugar, handwritten note' },
  { id: 'BO-1045', customer: 'Kabir Das', product: 'Block-print cushion covers', quantity: 4, pickup: offsetDate(2), advance: 0, total: 2400, status: 'Confirmed', notes: 'Indigo, 16 × 16 in' },
  { id: 'BO-1044', customer: 'Sana Qureshi', product: 'Eggless chocolate cake · ½ kg', quantity: 1, pickup: offsetDate(3), advance: 300, total: 900, status: 'Ready', notes: 'Gold lettering: Happy Birthday' },
];
const initialProducts = [
  { id: 'PR-CAKE-01', name: 'Chocolate cake', category: 'Cakes', description: 'Rich chocolate sponge, made to order.', pricePaise: 65000, available: true, preparationMinutes: 180, aliases: ['chocolate cakes', 'choco cake'], archived: false, createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z' },
  { id: 'PR-CAKE-02', name: 'Mango cake', category: 'Cakes', description: 'Seasonal mango cream cake.', pricePaise: 85000, available: true, preparationMinutes: 210, aliases: ['mango cakes'], archived: false, createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z' },
  { id: 'PR-BAKE-01', name: 'Eggless chocolate cake', category: 'Cakes', description: 'Egg-free chocolate sponge.', pricePaise: 70000, available: true, preparationMinutes: 210, aliases: ['eggless choco cake'], archived: false, createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z' },
  { id: 'PR-CRAFT-01', name: 'Terracotta planter set', category: 'Crafts', description: 'Set of three natural finish planters.', pricePaise: 120000, available: true, preparationMinutes: 0, aliases: ['planter set'], archived: false, createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z' },
];
const initialCustomers = [
  { id: 'CU-RINA', name: 'Rina Sharma', phone: '', notes: '', createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z' },
  { id: 'CU-ARJUN', name: 'Arjun Nair', phone: '', notes: '', createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z' },
  { id: 'CU-PRIYA', name: 'Priya Menon', phone: '', notes: '', createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z' },
  { id: 'CU-KABIR', name: 'Kabir Das', phone: '', notes: '', createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z' },
];
const emptyDraft = () => ({ customer: '', product: '', quantity: 1, pickup: '', advance: 0, advanceNeedsReview: false, total: 0, notes: '' });
const initials = (name) => name.trim().split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase() || '?';
const dateLabel = (value) => { if (!value) return 'Date not set'; const d = new Date(`${value}T12:00:00`); if (value === today()) return 'Today'; const tomorrow = offsetDate(1); if (value === tomorrow) return 'Tomorrow'; return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }); };
const money = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

function Icon({ name, size = 20 }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
    mic: <><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4m-4 0h8"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
    wallet: <><rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18m-5 5h.01"/></>,
    search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    arrow: <><path d="M5 12h14m-6-6 6 6-6 6"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    close: <><path d="m18 6-12 12M6 6l12 12"/></>,
    volume: <><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7m3-10a9 9 0 0 1 0 13"/></>,
    edit: <><path d="m15 5 4 4M4 20l4-.8L19 8a2 2 0 0 0-3-3L5 16z"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function parseOrder(text, base = emptyDraft()) {
  const lower = text.toLowerCase();
  const next = { ...base };
  const quantityWords = '(\\d+|one|two|three|four|five|six|ek|do|teen|char|paanch)';
  const correction = lower.match(new RegExp(`(?:change|make|set)\\s+(?:\\w+'s\\s+)?(?:order\\s+)?(?:to\\s+)?${quantityWords}\\b`, 'i'));
  const qty = lower.match(new RegExp(`\\b${quantityWords}\\s+(?:(?:eggless|chocolate)\\s+)*(?:cakes?|cupcakes?|brownies|cookies|kurta|dress|blouse|saree|planters?|candles?|flowers?)\\b`, 'i')) || correction;
  const numbers = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, ek: 1, do: 2, teen: 3, char: 4, paanch: 5 };
  if (qty && (lower.includes('order') || lower.includes('cake') || lower.includes('kurta') || lower.includes('change') || lower.includes('make'))) next.quantity = Number(qty[1]) || numbers[qty[1].toLowerCase()] || next.quantity;
  const customer = text.match(/(?:order\s+for|for)\s+([A-Za-z][A-Za-z'-]+(?:\s+[A-Za-z][A-Za-z'-]+)?)/i);
  if (customer && !lower.includes('change')) next.customer = customer[1].replace(/\s+(?:two|three|one|four|five|six)$/i, '').trim();
  const product = text.match(/\b(eggless\s+)?(chocolate\s+)?(cakes?|cupcakes?|brownies|cookies|kurta|dress|blouse|saree|planters?|candles?|flowers?)\b/i);
  if (product) next.product = `${product[1] || ''}${product[2] || ''}${product[3]}`.trim().replace(/\b\w/g, (c) => c.toUpperCase());
  const advancePayment = extractAdvancePayment(text);
  if (advancePayment.mentioned) {
    next.advance = advancePayment.amountRupees ?? '';
    next.advanceNeedsReview = advancePayment.amountRupees === null;
  }
  const dayWords = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };
  const day = lower.match(/\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/);
  if (day) { const d = new Date(); let delta = (dayWords[day[1]] - d.getDay() + 7) % 7; if (delta === 0) delta = 7; next.pickup = offsetDate(delta); }
  const iso = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/); if (iso) next.pickup = iso[1];
  if (correction && qty) next.quantity = Number(qty[1]) || numbers[qty[1].toLowerCase()] || next.quantity;
  return next;
}

function App() {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const [bootData] = useState(() => loadBusinessData(initialOrders, { initialProducts, initialCustomers }));
  const [orders, setOrders] = useState(bootData.orders);
  const [profile, setProfile] = useState(bootData.profile);
  const [products, setProducts] = useState(bootData.products);
  const [customers, setCustomers] = useState(bootData.customers);
  const [payments, setPayments] = useState(bootData.payments);
  const [storageError, setStorageError] = useState(bootData.storageError);
  const [workspace, setWorkspace] = useState(() => workspaceFromLocation(window.location));
  const activePage = workspace.page;
  const filter = workspace.filter;
  const [selectedCustomerId, setSelectedCustomerId] = useState(null);
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');
  const [customerSearchArchived, setCustomerSearchArchived] = useState(false);
  const [customerSearchNote, setCustomerSearchNote] = useState('');
  const [businessCommand, setBusinessCommand] = useState('');
  const [commandResult, setCommandResult] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);
  const [pendingStatus, setPendingStatus] = useState('');
  const [productChoices, setProductChoices] = useState([]);
  const [customerChoices, setCustomerChoices] = useState([]);
  const [quickCustomerOpen, setQuickCustomerOpen] = useState(false);
  const [quickCustomerForm, setQuickCustomerForm] = useState({ name: '', phone: '', notes: '' });
  const [micWarning, setMicWarning] = useState('');

  const [draft, setDraft] = useState(null);
  const [transcript, setTranscript] = useState('');
  const [command, setCommand] = useState('');
  const [voiceState, setVoiceState] = useState('idle');
  const [voiceCaptureHighlighted, setVoiceCaptureHighlighted] = useState(false);
  const [readbackState, setReadbackState] = useState('idle');
  const [voiceError, setVoiceError] = useState('');
  const language = profile.preferredLanguage;
  const [query, setQuery] = useState('');
  const [toast, setToast] = useState('');
  const [toastClosing, setToastClosing] = useState(false);
  const [recentOrderId, setRecentOrderId] = useState(null);
  const [editingOrder, setEditingOrder] = useState(null);
  const [paymentTargetOrderId, setPaymentTargetOrderId] = useState(null);
  const [editorClosing, setEditorClosing] = useState(false);
  const [editForm, setEditForm] = useState(null);
  const [editErrors, setEditErrors] = useState({});
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [showProfileSettings, setShowProfileSettings] = useState(false);
  const [profileDialogClosing, setProfileDialogClosing] = useState(false);
  const [profileForm, setProfileForm] = useState(null);
  const [profileErrors, setProfileErrors] = useState({});
  const [profileSaveError, setProfileSaveError] = useState('');
  const [whatsappPreview, setWhatsappPreview] = useState(null);
  const recognitionRef = useRef(null);
  const workspaceNavigationRef = useRef(null);
  const draftRef = useRef(draft); draftRef.current = draft;
  const confirmingDraftRef = useRef(false);
  const returnFocusRef = useRef(null);
  const profileTriggerRef = useRef(null);
  const profileMenuRef = useRef(null);
  const editorCloseTimerRef = useRef(null);
  const editorClosingRef = useRef(false);
  const profileCloseTimerRef = useRef(null);
  const profileClosingRef = useRef(false);
  const recentOrderTimerRef = useRef(null);
  const readbackTimerRef = useRef(null);
  const recognitionResultTimerRef = useRef(null);
  const voiceCaptureTimerRef = useRef(null);
  const voiceCaptureScrollTimerRef = useRef(null);
  const readbackRunRef = useRef(0);
  const micStreamRef = useRef(null); const audioContextRef = useRef(null); const analyserRef = useRef(null); const micFrameRef = useRef(null); const micLevelRef = useRef(0); const micVisualRef = useRef(null);
  const voiceRunRef = useRef(0);
  useEffect(() => {
    const navigation = createWorkspaceNavigation(window, (route) => { setWorkspace(route); setEditingOrder(null); setEditForm(null); setPendingStatus(''); });
    workspaceNavigationRef.current = navigation;
    return () => { navigation.dispose(); workspaceNavigationRef.current = null; };
  }, []);
  function navigateTo(page, nextFilter) {
    const route = normalizeWorkspace(page, nextFilter);
    if (workspaceNavigationRef.current) workspaceNavigationRef.current.navigate(route.page, route.filter);
    else setWorkspace(route);
  }
  useEffect(() => { if (storageError) return; if (!writeOrders(orders)) setStorageError('Orders could not be saved on this device. Check browser storage permissions.'); }, [orders, storageError]);
  useEffect(() => { if (storageError) return; if (!writeProfile(profile)) setStorageError('Profile settings could not be saved. Check browser storage permissions.'); }, [profile, storageError]);
  useEffect(() => { if (storageError) return; if (!writeProducts(products)) setStorageError('Catalogue could not be saved. Check browser storage permissions.'); }, [products, storageError]);
  useEffect(() => { if (storageError) return; if (!writeCustomers(customers)) setStorageError('Customer data could not be saved. Check browser storage permissions.'); }, [customers, storageError]);
  useEffect(() => { if (storageError) return; if (!writePayments(payments)) setStorageError('Payment history could not be saved. Check browser storage permissions.'); }, [payments, storageError]);
  useEffect(() => { if (storageError) return; if (!writeDataSchemaVersion()) setStorageError('The local data version could not be saved. Existing data has been kept.'); }, [storageError]);
  useEffect(() => { document.title = `${APP_NAME} — orders, in hand`; }, []);
  useEffect(() => () => {
    voiceRunRef.current += 1;
    recognitionRef.current?.stop();
    window.speechSynthesis?.cancel();
    stopMicrophoneVisualiser();
    readbackRunRef.current += 1;
    clearTimeout(editorCloseTimerRef.current);
    clearTimeout(profileCloseTimerRef.current);
    clearTimeout(recentOrderTimerRef.current);
    clearTimeout(readbackTimerRef.current);
    clearTimeout(recognitionResultTimerRef.current);
    clearTimeout(voiceCaptureTimerRef.current);
    clearTimeout(voiceCaptureScrollTimerRef.current);
  }, []);
  useEffect(() => {
    if (!toast) return undefined;
    setToastClosing(false);
    const closeTimer = setTimeout(() => setToastClosing(true), 2700);
    const removeTimer = setTimeout(() => setToast(''), 3000);
    return () => { clearTimeout(closeTimer); clearTimeout(removeTimer); };
  }, [toast]);
  useEffect(() => {
    if (!editingOrder) return undefined;
    const onKeyDown = (event) => { if (event.key === 'Escape') closeEditor(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingOrder]);
  useEffect(() => {
    if (!profileMenuOpen) return undefined;
    const closeOutside = (event) => { if (!profileMenuRef.current?.contains(event.target)) setProfileMenuOpen(false); };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') { setProfileMenuOpen(false); window.setTimeout(() => profileTriggerRef.current?.focus(), 0); }
    };
    document.addEventListener('mousedown', closeOutside);
    window.addEventListener('keydown', closeOnEscape);
    return () => { document.removeEventListener('mousedown', closeOutside); window.removeEventListener('keydown', closeOnEscape); };
  }, [profileMenuOpen]);
  useEffect(() => {
    if (!showProfileSettings) return undefined;
    const closeOnEscape = (event) => { if (event.key === 'Escape') closeProfileSettings(); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [showProfileSettings]);

  const filteredOrders = useMemo(() => filterOrdersForWorkspace(orders, filter, today(), (order) => paymentSummary(order, payments).outstandingPaise > 0)
    .filter((order) => `${order.customer} ${order.product} ${order.id}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => a.pickup.localeCompare(b.pickup)), [orders, filter, query, payments]);
  const todayOrders = orders.filter((order) => order.pickup === today() && !['Cancelled', 'Completed'].includes(order.lifecycleState || order.status)).length;
  const upcomingOrders = orders.filter((order) => order.pickup > today() && !['Cancelled', 'Completed'].includes(order.lifecycleState || order.status)).length;
  const paymentTotals = orders.reduce((sum, order) => { if ((order.lifecycleState || order.status) === 'Cancelled') return sum; const summary = paymentSummary(order, payments); return { paid: sum.paid + summary.paidPaise, outstanding: sum.outstanding + summary.outstandingPaise }; }, { paid: 0, outstanding: 0 });
  const preparingOrders = orders.filter((order) => (order.lifecycleState || order.status) === 'Preparing').length;
  const completedOrders = orders.filter((order) => (order.lifecycleState || order.status) === 'Completed').length;
  const completedSalesPaise = orders.filter((order) => (order.lifecycleState || order.status) === 'Completed').reduce((sum, order) => sum + order.totalPaise, 0);
  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const waveformState = ['queued', 'speaking'].includes(readbackState) ? readbackState : voiceState;
  const voiceStatus = readbackState === 'queued' ? 'Preparing spoken readback' : readbackState === 'speaking' ? 'Reading the order aloud' : readbackState === 'complete' ? 'Readback complete' : readbackState === 'error' ? 'Readback unavailable' : voiceState === 'listening' ? 'Listening now' : voiceState === 'processing' ? 'Preparing your draft' : voiceState === 'error' ? 'Voice unavailable' : voiceState === 'success' ? 'Draft ready to review' : 'Choose a language';
  const drawerPaymentSummary = editingOrder ? paymentSummary(editingOrder, payments) : null;
  const drawerStatus = editingOrder ? (editingOrder.lifecycleState || editingOrder.status) : '';
  const drawerWhatsAppKind = ({ Confirmed: 'confirmed', Preparing: 'preparing', 'Ready for Pickup': 'ready', Completed: 'completed' })[drawerStatus];

  function stopMicrophoneVisualiser() {
    if (micFrameRef.current !== null) window.cancelAnimationFrame(micFrameRef.current);
    micFrameRef.current = null;
    micStreamRef.current?.getTracks().forEach((track) => track.stop());
    micStreamRef.current = null; analyserRef.current = null;
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') void audioContextRef.current.close();
    audioContextRef.current = null; micLevelRef.current = 0;
    micVisualRef.current?.style.setProperty('--mic-level', '0');
  }

  async function startMicrophoneVisualiser(runId) {
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!navigator.mediaDevices?.getUserMedia || !AudioContextConstructor) {
      setMicWarning('Live microphone levels are unavailable here; speech input can still work.'); return;
    }
    let stream = null;
    let context = null;
    try {
      context = new AudioContextConstructor();
      try { await context.resume(); } catch { /* Recognition can continue when live levels are unavailable. */ }
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (runId !== voiceRunRef.current) { stream.getTracks().forEach((track) => track.stop()); if (context.state !== 'closed') void context.close(); return; }
      if (context.state === 'suspended') await context.resume();
      const analyser = context.createAnalyser(); analyser.fftSize = 256;
      const source = context.createMediaStreamSource(stream); source.connect(analyser);
      micStreamRef.current = stream; audioContextRef.current = context; analyserRef.current = analyser;
      setMicWarning('');
      const samples = new Uint8Array(analyser.fftSize);
      const readLevel = () => {
        if (runId !== voiceRunRef.current || !analyserRef.current) return;
        analyser.getByteTimeDomainData(samples);
        let energy = 0; for (const sample of samples) { const amplitude = (sample - 128) / 128; energy += amplitude * amplitude; }
        const live = Math.min(1, Math.sqrt(energy / samples.length) * 5.5);
        micLevelRef.current = micLevelRef.current * .68 + live * .32;
        micVisualRef.current?.style.setProperty('--mic-level', micLevelRef.current.toFixed(3));
        micFrameRef.current = window.requestAnimationFrame(readLevel);
      };
      readLevel();
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      if (context && context.state !== 'closed') void context.close();
      setMicWarning('Microphone level access was unavailable; browser speech recognition may still work. No audio is recorded or saved.');
    }
  }

  function createDraftFromText(text, mode = 'new') {
    const base = mode === 'correction' ? (draftRef.current || emptyDraft()) : emptyDraft();
    const result = parseOrder(text, base);
    const match = matchProductFromText(text, products);
    if (match.kind === 'matched') { const snapshot = snapshotProduct(match.product, result.quantity); Object.assign(result, snapshot, { product: match.product.name, total: snapshot.totalPaise / 100, priceOverridden: false }); setProductChoices([]); }
    else if (match.kind === 'ambiguous') { setProductChoices(match.choices); result.productMatchRequired = true; result.product = ''; result.productId = null; result.total = 0; }
    else if (mode !== 'correction') { setProductChoices([]); result.productId = null; result.unitPricePaise = null; result.totalPaise = null; }
    const customerMatches = matchCustomers(customers, result.customer);
    if (customerMatches.length === 1) { result.customer = customerMatches[0].name; result.customerId = customerMatches[0].id; result.customerMatchRequired = false; setCustomerChoices([]); }
    else if (customerMatches.length > 1) { setCustomerChoices(customerMatches); result.customerId = null; result.customerMatchRequired = true; }
    else { setCustomerChoices([]); result.customerMatchRequired = false; if (mode !== 'correction') result.customerId = null; }
    setQuickCustomerOpen(false);
    confirmingDraftRef.current = false; setDraft(result); setVoiceState('success'); setVoiceError('');
    return result;
  }

  function handleBusinessCommand(text) {
    const intent = parseBusinessCommand(text); setBusinessCommand(text); setCommandResult(null); setPendingAction(null);
    if (intent.kind === 'unknown') { setCommandResult({ message: intent.reason, tone: 'info' }); return; }
    if (intent.kind === 'query') {
      if (intent.query === 'today-pickups') { navigateTo('Orders', 'Today'); setCommandResult({ message: 'Showing today’s pickups.', tone: 'success' }); }
      if (intent.query === 'pending-payments') { navigateTo('Payments', 'Unpaid'); setCommandResult({ message: 'Showing balances that still need to be recorded.', tone: 'success' }); }
      if (intent.query === 'customer-search') {
        const matches = findCustomerCandidates(customers, intent.customerName);
        const displayName = matches[0]?.name.split(/\s+/)[0] || intent.customerName;
        const normalizedQuery = intent.customerName.toLocaleLowerCase('en-IN').trim();
        const isASRMatch = Boolean(matches.length && !matches.some((customer) => customer.name.toLocaleLowerCase('en-IN').includes(normalizedQuery) || normalizedQuery.includes(customer.name.toLocaleLowerCase('en-IN'))));
        setSelectedCustomerId(matches.length === 1 ? matches[0].id : null);
        setCustomerSearchQuery(displayName);
        setCustomerSearchArchived(Boolean(matches.length && matches.every((customer) => customer.archived)));
        setCustomerSearchNote(isASRMatch ? `Showing the closest saved name match for “${intent.customerName}”. Check the customer before continuing.` : '');
        navigateTo('Customers');
        setCommandResult({ message: matches.length > 1 ? `${matches.length} customers match. Select the right customer to view their history.` : matches.length === 1 ? `Showing ${matches[0].name} and their order history.` : `No saved customer matches “${intent.customerName}”.`, tone: matches.length ? 'success' : 'info' });
      }
      return;
    }
    if (intent.action === 'create-order') {
      navigateTo('Voice Assistant'); openDraft(); createDraftFromText(text); setCommandResult({ message: 'Order details are in a draft. Review them and confirm the order when ready.', tone: 'success' }); return;
    }
    if (intent.action === 'order-ready') {
      const target = getCommandTarget(intent, orders);
      if (target.error) { setCommandResult({ message: target.error, tone: 'error' }); return; }
      if (!validNextStates(target.order).includes('Ready for Pickup')) { setCommandResult({ message: `${target.order.id} must be in preparation before it can be marked ready.`, tone: 'error' }); return; }
      setPendingAction({ type: 'ready', order: target.order }); return;
    }
    if (intent.action === 'record-payment') {
      const name = intent.customerName.toLocaleLowerCase('en-IN');
      const candidateOrders = orders.filter((order) => order.customer.toLocaleLowerCase('en-IN') === name && paymentSummary(order, payments).outstandingPaise > 0 && !['Cancelled'].includes(order.lifecycleState || order.status));
      if (!candidateOrders.length) { setCommandResult({ message: `No outstanding order was found for ${intent.customerName}.`, tone: 'info' }); return; }
      setPendingAction({ type: 'payment', orders: candidateOrders, order: candidateOrders.length === 1 ? candidateOrders[0] : null, amountPaise: intent.amountPaise, method: intent.method, paymentDate: today(), note: `Voice note: ${text}` });
      if (!intent.amountPaise) setCommandResult({ message: 'Enter the amount to prepare this payment draft.', tone: 'info' });
      else if (!intent.method) setCommandResult({ message: 'Choose the payment method to complete this payment draft.', tone: 'info' });
    }
  }

  function approvePendingAction() {
    if (!pendingAction?.order) return;
    if (pendingAction.type === 'payment' && (!Number.isSafeInteger(pendingAction.amountPaise) || pendingAction.amountPaise < 1 || !pendingAction.method)) { setCommandResult({ message: 'Enter a valid amount and payment method before approval.', tone: 'error' }); return; }
    if (pendingAction.type === 'ready') {
      const result = transitionOrder(orders, pendingAction.order.id, 'Ready for Pickup');
      if (result.error) { setCommandResult({ message: result.error, tone: 'error' }); setPendingAction(null); return; }
      setOrders(result.orders); setToast(`${pendingAction.order.id} marked ready for pickup.`); setPendingAction(null); setCommandResult({ message: 'Order status updated after your approval.', tone: 'success' }); return;
    }
    if (pendingAction.type === 'payment') {
      const result = recordPayment(payments, pendingAction.order, { amountPaise: pendingAction.amountPaise, method: pendingAction.method, paymentDate: pendingAction.paymentDate, note: pendingAction.note });
      if (Object.keys(result.errors).length) { setCommandResult({ message: result.errors.amountPaise || 'Payment details need attention.', tone: 'error' }); return; }
      savePaymentRecords(result.payments); setToast('Payment recorded on this device.'); setPendingAction(null); setCommandResult({ message: 'Payment recorded after your approval.', tone: 'success' });
    }
  }

  function savePaymentRecords(nextPayments) {
    const added = nextPayments.filter((payment) => !payments.some((existing) => existing.id === payment.id));
    setPayments(nextPayments);
    if (added.length) setOrders((current) => current.map((order) => {
      const orderPayments = added.filter((payment) => payment.orderId === order.id);
      if (!orderPayments.length) return order;
      const activity = [...(order.activity || []), ...orderPayments.map((payment) => ({ type: 'payment-received', at: payment.createdAt || `${payment.paymentDate}T12:00:00`, label: `Payment received: ₹${(payment.amountPaise / 100).toLocaleString('en-IN')} via ${payment.method}` }))];
      return { ...order, activity, updatedAt: new Date().toISOString() };
    }));
  }

  function readBack(order) {
    const runId = ++readbackRunRef.current;
    clearTimeout(readbackTimerRef.current);
    if (!speechSupported || typeof SpeechSynthesisUtterance === 'undefined') { setReadbackState('error'); setToast('Read aloud is not supported in this browser.'); return; }
    window.speechSynthesis.cancel();
    const paidAmount = order.id ? paymentSummary(order, payments).paidPaise / 100 : Number(order.advance || 0);
    const line = `${order.customer || 'Customer not set'}. ${order.quantity || 1} ${order.product || 'item not set'}. Pickup ${dateLabel(order.pickup)}. Paid so far ${money(paidAmount)}.`;
    const utterance = new SpeechSynthesisUtterance(line); utterance.lang = language; utterance.rate = 0.92;
    setReadbackState('queued');
    utterance.onstart = () => { if (runId === readbackRunRef.current) setReadbackState('speaking'); };
    utterance.onend = () => {
      if (runId !== readbackRunRef.current) return;
      setReadbackState('complete');
      readbackTimerRef.current = window.setTimeout(() => { if (runId === readbackRunRef.current) setReadbackState('idle'); }, 1400);
    };
    utterance.onerror = (event) => {
      if (runId !== readbackRunRef.current) return;
      const wasCancelled = event.error === 'canceled' || event.error === 'interrupted';
      setReadbackState(wasCancelled ? 'idle' : 'error');
      if (!wasCancelled) setToast('The order could not be read aloud. Try again.');
    };
    try { window.speechSynthesis.speak(utterance); }
    catch { setReadbackState('error'); setToast('The order could not be read aloud. Try again.'); }
  }
  function openDraft() { confirmingDraftRef.current = false; setDraft(emptyDraft()); setTranscript(''); setCommand(''); setVoiceError(''); setVoiceState('idle'); }
  function openWhatsAppPreview(phone, message) {
    const normalized = normalizeWhatsAppPhone(phone);
    if (!normalized.valid) { setToast(normalized.error); return; }
    setWhatsappPreview({ recipient: normalized.e164, message });
  }
  function prepareOrderMessage(kind, order) {
    const customer = customers.find((item) => item.id === order.customerId) || customers.find((item) => item.name.trim().toLocaleLowerCase('en-IN') === String(order.customer).trim().toLocaleLowerCase('en-IN'));
    if (!customer || !normalizeWhatsAppPhone(customer.phone).valid) { setToast('Add a valid customer phone number before preparing a WhatsApp message.'); return; }
    const summary = paymentSummary(order, payments);
    const message = createWhatsAppMessage(kind, {
      shopName: profile.shopName, customerName: order.customer, order,
      pickupLabel: dateLabel(order.pickup), totalPaise: summary.totalPaise,
      paidPaise: summary.paidPaise, outstandingPaise: summary.outstandingPaise,
    });
    openWhatsAppPreview(customer.phone, message);
  }
  function navigateToVoiceCapture() {
    navigateTo('Voice Assistant');
    openDraft();
    setVoiceCaptureHighlighted(true);
    clearTimeout(voiceCaptureTimerRef.current);
    voiceCaptureScrollTimerRef.current = window.setTimeout(() => {
      document.getElementById('voice-entry')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      document.getElementById('voice-capture-mic')?.focus({ preventScroll: true });
    }, 60);
    voiceCaptureTimerRef.current = window.setTimeout(() => setVoiceCaptureHighlighted(false), 2400);
  }
  function handleOrderCaptureTranscript(text) {
    const hasCatalogMatch = matchProductFromText(text, products).kind !== 'missing';
    const route = routeVoiceTranscript(text, 'order-capture', hasCatalogMatch);
    if (route.route === 'customer-search') { handleBusinessCommand(text); setVoiceState('success'); return null; }
    if (route.route === 'assistant-command') { navigateTo('Voice Assistant'); handleBusinessCommand(text); setVoiceState('success'); return null; }
    if (route.route === 'clarify') { setVoiceError(route.message); setVoiceState('error'); return null; }
    const result = createDraftFromText(text, 'new');
    setVoiceState('success'); setVoiceError('');
    return result;
  }
  function startListening(mode = 'new') {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) { setVoiceError('Speech recognition is unavailable here. Type your order below and tap Create draft.'); setVoiceState('error'); return; }
    stopMicrophoneVisualiser(); const runId = ++voiceRunRef.current; setMicWarning('Requesting microphone access for live levels…');
    window.speechSynthesis?.cancel();
    readbackRunRef.current += 1;
    clearTimeout(readbackTimerRef.current);
    setReadbackState('idle');
    setVoiceError(''); setVoiceState('listening');
    const recognition = new Recognition(); recognition.lang = language; recognition.interimResults = true; recognition.continuous = false;
    recognitionRef.current = recognition;
    clearTimeout(recognitionResultTimerRef.current);
    let finalText = '';
    recognition.onresult = (event) => {
      if (runId !== voiceRunRef.current) return;
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) { const part = event.results[i][0].transcript; if (event.results[i].isFinal) finalText += `${part} `; else interim += part; }
      const value = (finalText + interim).trim(); if (mode === 'correction') setCommand(value); else if (mode === 'command') setBusinessCommand(value); else setTranscript(value);
      if (finalText.trim()) {
        if (mode === 'command') { setVoiceState('processing'); handleBusinessCommand(finalText.trim()); setVoiceState('success'); return; }
        setVoiceState('processing');
        if (mode === 'correction') { const result = createDraftFromText(finalText.trim(), 'correction'); setVoiceState('success'); readBack(result); return; }
        const result = handleOrderCaptureTranscript(finalText.trim());
        if (result) recognitionResultTimerRef.current = window.setTimeout(() => { recognitionResultTimerRef.current = null; readBack(result); }, 250);
      }
    };
    recognition.onerror = (event) => { if (runId !== voiceRunRef.current) return; voiceRunRef.current += 1; clearTimeout(recognitionResultTimerRef.current); recognitionResultTimerRef.current = null; setVoiceState('error'); stopMicrophoneVisualiser(); setVoiceError(event.error === 'not-allowed' || event.error === 'service-not-allowed' ? 'Microphone access was denied. Allow it in your browser settings, or type your order below.' : event.error === 'no-speech' ? 'No speech heard. Try again or type your order.' : `Voice input stopped (${event.error}). You can still type your order.`); };
    recognition.onend = () => { if (runId === voiceRunRef.current) { voiceRunRef.current += 1; stopMicrophoneVisualiser(); setVoiceState((state) => state === 'listening' ? 'idle' : state); } };
    try { recognition.start(); void startMicrophoneVisualiser(runId); } catch { voiceRunRef.current += 1; stopMicrophoneVisualiser(); setVoiceState('error'); setVoiceError('Could not start the microphone. Try again or type your order.'); }
  }
  function createFromText() {
    if (!transcript.trim()) { setVoiceError('Type or say an order first.'); return; }
    setVoiceState('processing'); const next = handleOrderCaptureTranscript(transcript); if (next) readBack(next);
  }
  function applyCorrection() {
    if (!command.trim()) { startListening('correction'); return; }
    const next = createDraftFromText(command, 'correction'); setVoiceState('success'); readBack(next); setCommand('');
  }
  function confirmOrder() {
    if (confirmingDraftRef.current) return;
    if (!draft?.customer.trim() || !draft?.product.trim()) { setVoiceError('Add a customer and product before confirming.'); return; }
    if (draft.customerMatchRequired && !draft.customerId) { setVoiceError('Choose which saved customer this order belongs to before confirming.'); return; }
    if (!draft.pickup) { setVoiceError('Choose a pickup date before confirming.'); return; }
    if (draft.productMatchRequired) { setVoiceError('Choose the matching catalogue product before confirming.'); return; }
    if (draft.advanceNeedsReview) { setVoiceError('An advance was mentioned, but its amount needs review. Enter the correct amount or 0 before confirming.'); return; }
    const advanceAmount = Number(draft.advance);
    if (!Number.isFinite(advanceAmount) || advanceAmount < 0) { setVoiceError('Enter a valid advance amount, or 0 if no payment was received.'); return; }
    const quantity = Number(draft.quantity) || 1;
    const totalPaise = Number.isSafeInteger(draft.totalPaise) && !draft.priceOverridden ? draft.totalPaise : rupeesToPaise(draft.total || 0);
    if (totalPaise <= 0) { setVoiceError('Enter the product price before confirming. BolOrder never guesses a price.'); return; }
    confirmingDraftRef.current = true;
    const createdAt = new Date().toISOString();
    const activity = [{ type: 'created', at: createdAt, label: 'Order created' }, { type: 'confirmed', at: createdAt, label: 'Order confirmed' }];
    const order = { ...draft, id: `BO-${String(Date.now()).slice(-5)}`, status: 'Confirmed', lifecycleState: 'Confirmed', quantity, advance: 0, totalPaise, total: totalPaise / 100, unitPricePaise: Math.round(totalPaise / quantity), createdAt, updatedAt: createdAt, activity };
    let nextPayments = payments;
    const initialAdvance = advanceAmount;
    if (initialAdvance > 0) {
      const result = recordPayment(payments, order, { amountPaise: rupeesToPaise(initialAdvance), method: 'Other', paymentDate: today(), note: 'Advance received while confirming the order.' });
      if (Object.keys(result.errors).length) { confirmingDraftRef.current = false; setVoiceError(result.errors.amountPaise); return; }
      nextPayments = result.payments;
      activity.push({ type: 'payment-received', at: createdAt, label: `Advance recorded: ₹${initialAdvance.toLocaleString('en-IN')}` });
    }
    setPayments(nextPayments); setOrders((current) => [order, ...current]); navigateTo('Overview'); setDraft(null); setCustomerChoices([]); setProductChoices([]); setToast('Order confirmed and added to your orders.');
    setRecentOrderId(order.id);
    clearTimeout(recentOrderTimerRef.current);
    recentOrderTimerRef.current = window.setTimeout(() => setRecentOrderId(null), 1500);
  }
  function updateDraft(key, value) {
    if (key === 'product') setProductChoices([]);
    const customerMatches = key === 'customer' ? matchCustomers(customers, value) : null;
    if (customerMatches) setCustomerChoices(customerMatches.length > 1 ? customerMatches : []);
    setDraft((current) => {
      const updated = { ...current, [key]: value };
      if (key === 'advance') { const amount = String(value).trim(); updated.advanceNeedsReview = !amount || !Number.isFinite(Number(amount)) || Number(amount) < 0; }
      if (key === 'customer') { updated.customerId = customerMatches.length === 1 ? customerMatches[0].id : null; updated.customerMatchRequired = customerMatches.length > 1; }
      if (key === 'product') { updated.productId = null; updated.unitPricePaise = null; updated.totalPaise = null; updated.total = 0; updated.priceOverridden = false; updated.productMatchRequired = false; }
      if (key === 'total') { updated.priceOverridden = true; updated.totalPaise = rupeesToPaise(value || 0); updated.unitPricePaise = Math.round(updated.totalPaise / (Number(updated.quantity) || 1)); }
      if (key === 'quantity' && updated.productId && !updated.priceOverridden) { const product = products.find((item) => item.id === updated.productId); if (product) { const snapshot = snapshotProduct(product, Number(value) || 1); updated.totalPaise = snapshot.totalPaise; updated.total = snapshot.totalPaise / 100; updated.unitPricePaise = snapshot.unitPricePaise; } }
      if (key === 'customer') updated.customerId = null;
      return updated;
    });
  }
  function chooseCatalogProduct(product) {
    const snapshot = snapshotProduct(product, Number(draft?.quantity) || 1);
    setDraft((current) => ({ ...current, ...snapshot, product: product.name, total: snapshot.totalPaise / 100, priceOverridden: false, productMatchRequired: false }));
    setProductChoices([]); setVoiceError('');
  }
  function selectCustomer(customer) {
    setDraft((current) => ({ ...current, customer: customer.name, customerId: customer.id, customerMatchRequired: false }));
    setCustomerChoices([]);
  }
  function saveQuickCustomer(event) {
    event.preventDefault();
    const result = createCustomer(customers, quickCustomerForm);
    if (Object.keys(result.errors).length) { setVoiceError(result.errors.name || result.errors.phone); return; }
    setCustomers(result.customers); selectCustomer(result.customer); setQuickCustomerOpen(false); setQuickCustomerForm({ name: '', phone: '', notes: '' }); setToast(result.duplicate ? 'Linked the existing customer.' : 'Customer added to your list.');
  }
  function confirmOrderStatus() {
    const result = transitionOrder(orders, editingOrder.id, pendingStatus);
    if (result.error) { setToast(result.error); setPendingStatus(''); return; }
    setOrders(result.orders); setEditingOrder(result.orders.find((order) => order.id === editingOrder.id)); setPendingStatus(''); setToast(`Order moved to ${pendingStatus}.`);
  }
  function openEditor(order, trigger) {
    clearTimeout(editorCloseTimerRef.current);
    editorClosingRef.current = false;
    setEditorClosing(false);
    returnFocusRef.current = trigger || null;
    setEditingOrder(order);
    setPendingStatus('');
    setEditForm({ customer: order.customer, product: order.product, quantity: String(order.quantity), pickup: order.pickup, advance: String(paymentSummary(order, payments).paidPaise / 100), notes: order.notes || '' });
    setEditErrors({});
  }
  function openPaymentForOrder(order) {
    setPaymentTargetOrderId(order.id);
    navigateTo('Payments', 'Unpaid');
    closeEditor();
  }
  function closeEditor() {
    if (!editingOrder || editorClosingRef.current) return;
    editorClosingRef.current = true;
    setEditorClosing(true);
    editorCloseTimerRef.current = window.setTimeout(() => {
      setEditingOrder(null); setEditForm(null); setEditErrors({}); setEditorClosing(false);
      editorClosingRef.current = false;
      returnFocusRef.current?.focus();
    }, 190);
  }
  function keepDrawerFocus(event) {
    if (event.key !== 'Tab') return;
    const focusable = [...event.currentTarget.querySelectorAll('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])')];
    if (!focusable.length) return;
    const first = focusable[0]; const last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
  function saveOrderChanges(event) {
    event.preventDefault();
    if (!editingOrder || !editForm || editorClosingRef.current) return;
    const errors = validateOrderEdit(editForm);
    const currentPaidPaise = paymentSummary(editingOrder, payments).paidPaise;
    const desiredPaidPaise = rupeesToPaise(editForm.advance);
    if (desiredPaidPaise < currentPaidPaise) errors.advance = 'Payment history cannot be reduced here. Review the payment ledger instead.';
    setEditErrors(errors);
    if (Object.keys(errors).length) return;
    if (desiredPaidPaise > currentPaidPaise) {
      const payment = recordPayment(payments, editingOrder, { amountPaise: desiredPaidPaise - currentPaidPaise, method: 'Other', paymentDate: today(), note: 'Additional advance recorded from the order editor.' });
      if (Object.keys(payment.errors).length) { setEditErrors((current) => ({ ...current, advance: payment.errors.amountPaise })); return; }
      savePaymentRecords(payment.payments);
    }
    const safeForm = { ...editForm, advance: String(editingOrder.advance || 0) };
    const updatedOrder = updateOrder([editingOrder], editingOrder.id, safeForm)[0];
    setOrders((current) => updateOrder(current, editingOrder.id, safeForm));
    closeEditor();
    setToast(`${updatedOrder.customer}’s order was updated.`);
  }
  function updateEditField(key, value) {
    setEditForm((current) => ({ ...current, [key]: value }));
    setEditErrors((current) => ({ ...current, [key]: undefined }));
  }
  function toggleProfileMenu(event) {
    profileTriggerRef.current = event.currentTarget;
    setProfileMenuOpen((open) => !open);
  }
  function openProfileSettings(trigger = profileTriggerRef.current) {
    clearTimeout(profileCloseTimerRef.current);
    profileClosingRef.current = false;
    setProfileDialogClosing(false);
    profileTriggerRef.current = trigger;
    setProfileMenuOpen(false);
    setProfileForm({ ...profile });
    setProfileErrors({});
    setProfileSaveError('');
    setShowProfileSettings(true);
  }
  function closeProfileSettings() {
    if (!showProfileSettings || profileClosingRef.current) return;
    profileClosingRef.current = true;
    setProfileDialogClosing(true);
    profileCloseTimerRef.current = window.setTimeout(() => {
      setShowProfileSettings(false); setProfileForm(null); setProfileErrors({}); setProfileSaveError(''); setProfileDialogClosing(false);
      profileClosingRef.current = false;
      profileTriggerRef.current?.focus();
    }, 190);
  }
  function updateProfileField(key, value) {
    setProfileForm((current) => ({ ...current, [key]: value }));
    setProfileErrors((current) => ({ ...current, [key]: undefined }));
    setProfileSaveError('');
  }
  function saveProfileSettings(event) {
    event.preventDefault();
    if (storageError) { setProfileSaveError(storageError); return; }
    if (!profileForm || profileClosingRef.current) return;
    const errors = validateProfile(profileForm);
    setProfileErrors(errors);
    if (Object.keys(errors).length) return;
    const updatedProfile = {
      sellerName: profileForm.sellerName.trim(),
      shopName: profileForm.shopName.trim(),
      businessType: profileForm.businessType.trim(),
      preferredLanguage: profileForm.preferredLanguage,
    };
    if (!writeProfile(updatedProfile)) { setProfileSaveError('Could not save settings. Check browser storage and try again.'); return; }
    setProfile(updatedProfile);
    closeProfileSettings();
    setToast('Profile and shop settings saved.');
  }

  return <LazyMotion features={domAnimation}><MotionConfig reducedMotion="user"><div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#/overview" onClick={(event) => { event.preventDefault(); navigateTo('Overview'); }} aria-label="BolOrder home"><span className="brand-mark"><span></span><span></span><span></span></span><span>bol<span className="brand-light">order</span></span></a>
      <button className="shop-switch" type="button" onClick={(event) => openProfileSettings(event.currentTarget)} aria-label={`Edit ${profile.shopName} shop settings`}><span className="shop-avatar">{initials(profile.shopName)}</span><span className="shop-switch-copy"><b>{profile.shopName}</b><small>{profile.businessType}</small></span><Icon name="edit" size={15}/></button>
      <p className="nav-label">WORKSPACE</p>
      <nav className="side-nav" aria-label="Main navigation">
        <button className={`nav-item ${activePage === 'Overview' ? 'active' : ''}`} aria-current={activePage === 'Overview' ? 'page' : undefined} onClick={() => navigateTo('Overview')}><Icon name="grid"/><span>Overview</span></button>
        <button className={`nav-item ${activePage === 'Voice Assistant' ? 'active' : ''}`} aria-current={activePage === 'Voice Assistant' ? 'page' : undefined} onClick={() => navigateTo('Voice Assistant')}><Icon name="mic"/><span>Voice Assistant</span></button>
        <button className={`nav-item ${activePage === 'Orders' ? 'active' : ''}`} aria-current={activePage === 'Orders' ? 'page' : undefined} onClick={() => navigateTo('Orders', 'All orders')}><Icon name="calendar"/><span>Orders</span><span className="nav-count">{orders.length}</span></button>
        <button className={`nav-item ${activePage === 'Customers' ? 'active' : ''}`} aria-current={activePage === 'Customers' ? 'page' : undefined} onClick={() => navigateTo('Customers')}><Icon name="grid"/><span>Customers</span></button>
        <button className={`nav-item ${activePage === 'Catalogue' ? 'active' : ''}`} aria-current={activePage === 'Catalogue' ? 'page' : undefined} onClick={() => navigateTo('Catalogue')}><Icon name="plus"/><span>Catalogue</span></button>
        <button className={`nav-item ${activePage === 'Schedule' ? 'active' : ''}`} aria-current={activePage === 'Schedule' ? 'page' : undefined} onClick={() => navigateTo('Schedule')}><Icon name="clock"/><span>Schedule</span></button>
        <button className={`nav-item ${activePage === 'Payments' ? 'active' : ''}`} aria-current={activePage === 'Payments' ? 'page' : undefined} onClick={() => navigateTo('Payments')}><Icon name="wallet"/><span>Payments</span><span className="nav-count">{orders.filter((order) => paymentSummary(order, payments).outstandingPaise > 0).length}</span></button>
      </nav>
      <p className="nav-label nav-preferences-label">PREFERENCES</p>
      <button className="nav-item profile-settings-nav" onClick={() => openProfileSettings(profileTriggerRef.current)}><Icon name="edit"/><span>Profile &amp; settings</span></button>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-wave">〰</div><strong>Say it. We’ll sort it.</strong><p>Capture an order while the details are fresh.</p><button onClick={navigateToVoiceCapture}>Try voice orders <Icon name="arrow" size={16}/></button></div><div className="profile-menu-wrap" ref={profileMenuRef}><button className="profile" ref={profileTriggerRef} type="button" onClick={toggleProfileMenu} aria-haspopup="menu" aria-expanded={profileMenuOpen} aria-controls="profile-settings-menu"><span className="profile-avatar">{initials(profile.sellerName)}</span><span className="profile-details"><b>{profile.sellerName}</b><small>{profile.shopName}</small></span><span className="profile-caret" aria-hidden="true">⌃</span></button>{profileMenuOpen && <div className="profile-menu" id="profile-settings-menu" role="menu" aria-label="Profile menu"><div className="profile-menu-heading"><span>YOUR BUSINESS</span><b>{profile.shopName}</b></div><button type="button" role="menuitem" onClick={() => openProfileSettings(profileTriggerRef.current)}><Icon name="edit" size={16}/> Profile &amp; settings <Icon name="arrow" size={15}/></button></div>}</div></div>
    </aside>
    <main className="main-content" id="home">
      <header className="topbar"><div className="breadcrumb">{activePage !== 'Overview' && <button type="button" className="breadcrumb-back" onClick={() => navigateTo('Overview')}>← Back to Overview</button>}<span className="breadcrumb-root">Workspace</span><span>/</span><b>{activePage === 'Orders' || activePage === 'Payments' ? filter : activePage}</b></div><div className="topbar-right"><span className="today-chip" title={`${profile.shopName} · ${profile.businessType}`}><i></i> {profile.shopName}</span><div className="top-avatar" role="img" aria-label={profile.sellerName}>{initials(profile.sellerName)}</div></div></header>
      <div className="content-wrap">
        {storageError && <div className="storage-warning" role="alert"><span>Saved business data is currently read-only: {storageError} Your existing LocalStorage records have not been replaced.</span><button type="button" onClick={() => window.location.reload()}>Reload</button></div>}
        {activePage === 'Overview' && <section className="welcome-row"><div><p className="eyebrow">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase()}</p><h1>{greeting}, {profile.sellerName.split(/\s+/)[0]} <span className="sun">✳</span></h1><p className="welcome-sub">Here’s what’s happening with your orders today.</p></div><button className="primary-button" onClick={navigateToVoiceCapture}><Icon name="mic"/> Add order by voice</button></section>}
        {activePage === 'Overview' && <section className="metric-grid" aria-label="Business summary">
          <button type="button" className={`metric-card ${activePage === 'Orders' && filter === 'Today' ? 'metric-selected' : ''}`} aria-label={`Open today's pickups in Orders, ${todayOrders} orders`} onClick={() => navigateTo('Orders', 'Today')}><span className="metric-icon icon-blue"><Icon name="calendar"/></span><span className="metric-title">Today’s pickups</span><strong>{todayOrders.toString().padStart(2, '0')}</strong><span className="metric-foot"><span className="tiny-dot dot-blue"></span> Orders due today <Icon name="arrow" size={15}/></span></button>
          <button type="button" className={`metric-card ${activePage === 'Orders' && filter === 'Upcoming' ? 'metric-selected' : ''}`} aria-label={`Open upcoming pickups in Orders, ${upcomingOrders} orders`} onClick={() => navigateTo('Orders', 'Upcoming')}><span className="metric-icon icon-purple"><Icon name="clock"/></span><span className="metric-title">Upcoming pickups</span><strong>{upcomingOrders.toString().padStart(2, '0')}</strong><span className="metric-foot"><span className="tiny-dot dot-purple"></span> Coming up soon <Icon name="arrow" size={15}/></span></button>
          <button type="button" className={`metric-card ${activePage === 'Payments' && filter === 'Unpaid' ? 'metric-selected' : ''}`} aria-label={`Open outstanding balances in Payments, ${money(paymentTotals.outstanding / 100)} due`} onClick={() => navigateTo('Payments', 'Unpaid')}><span className="metric-icon icon-orange"><Icon name="wallet"/></span><span className="metric-title">Outstanding balance</span><strong>{money(paymentTotals.outstanding / 100)}</strong><span className="metric-foot"><span className="tiny-dot dot-orange"></span> Across saved orders <Icon name="arrow" size={15}/></span></button>
          <button type="button" className={`metric-card ${activePage === 'Orders' && filter === 'Preparing' ? 'metric-selected' : ''}`} aria-label={`Open orders in preparation, ${preparingOrders} orders`} onClick={() => navigateTo('Orders', 'Preparing')}><span className="metric-icon icon-blue"><Icon name="clock"/></span><span className="metric-title">In preparation</span><strong>{preparingOrders.toString().padStart(2, '0')}</strong><span className="metric-foot">Current work in progress <Icon name="arrow" size={15}/></span></button>
          <button type="button" className={`metric-card ${activePage === 'Orders' && filter === 'Completed' ? 'metric-selected' : ''}`} aria-label={`Open completed orders and sales, ${completedOrders} completed orders`} onClick={() => navigateTo('Orders', 'Completed')}><span className="metric-icon icon-purple"><Icon name="wallet"/></span><span className="metric-title">Sales recorded</span><strong>{money(completedSalesPaise / 100)}</strong><span className="metric-foot">{completedOrders} completed orders <Icon name="arrow" size={15}/></span></button>
        </section>}
        {['Overview', 'Voice Assistant'].includes(activePage) && <section ref={micVisualRef} className={`voice-banner voice-${voiceState} readback-${readbackState}`} id="voice-entry" aria-labelledby="voice-title">
          <div className="voice-copy"><div className="voice-kicker"><span className="live-pip"></span> VOICE ORDER CAPTURE</div><h2 id="voice-title">Orders, captured in the moment.</h2><p>Speak naturally. Check the details. Confirm when you’re ready.</p><div className="voice-demo"><span className="quote-mark">“</span> Add an order for Rina: two eggless chocolate cakes, Saturday pickup, 500 rupees advance.<span className="quote-mark quote-close">”</span></div><VoiceExperience state={readbackState === 'speaking' || readbackState === 'queued' ? readbackState : readbackState === 'error' ? 'error' : voiceState} micWarning={micWarning}/></div>
          <div className="voice-controls">
            <button id="voice-capture-mic" className={`listen-button ${voiceState === 'listening' ? 'is-listening' : ''} ${voiceCaptureHighlighted ? 'voice-cta-highlight' : ''}`} onClick={() => voiceState === 'listening' ? recognitionRef.current?.stop() : startListening('new')} disabled={voiceState === 'processing'} aria-label={voiceState === 'listening' ? 'Stop listening' : voiceState === 'processing' ? 'Processing speech' : 'Start speaking'}><span className="mic-control-icon"><Icon name="mic" size={22}/></span><span>{voiceState === 'listening' ? 'Stop listening' : voiceState === 'processing' ? 'Processing…' : 'Start speaking'}</span></button>
            <div className={`waveform waveform-${waveformState}`} aria-hidden="true">
              {Array.from({ length: 23 }, (_, index) => (
                <i
                  key={index}
                  style={{ '--bar': `${8 + ((index * 17) % 23)}px`, '--delay': `${(index % 7) * 70}ms` }}
                />
              ))}
            </div>
            <div className="voice-control-footer"><span aria-live="polite">{voiceStatus}</span><label className="language-select"><span className="sr-only">Speech language</span><select value={language} onChange={(event) => setProfile((current) => ({ ...current, preferredLanguage: event.target.value }))} aria-label="Speech language"><option value="en-IN">English (India)</option><option value="hi-IN">हिन्दी</option></select></label></div>
          </div>
        </section>}
        {['Overview', 'Voice Assistant'].includes(activePage) && <>
        <div className="manual-entry"><Icon name="edit" size={17}/><label className="sr-only" htmlFor="manual-order">Type an order if you prefer</label><input id="manual-order" value={transcript} onChange={(e) => setTranscript(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && createFromText()} placeholder="Or type an order: Rina, two chocolate cakes…"/><button onClick={createFromText} disabled={!transcript.trim()}>Create draft <Icon name="arrow" size={15}/></button></div>
        {voiceState === 'listening' && <div className="voice-feedback listening-feedback" role="status"><span className="listening-pulse"><Icon name="mic" size={16}/></span><div><b>Listening…</b><span>Say the order in {language === 'hi-IN' ? 'Hindi' : 'English (India)'}. Tap stop when you’re done.</span></div></div>}
        {voiceState === 'processing' && <div className="voice-feedback" role="status"><span className="spinner"></span><div><b>Getting the details</b><span>Turning what you said into an editable draft…</span></div></div>}
        {voiceState === 'error' && voiceError && <div className="voice-feedback error-feedback" role="alert"><span className="feedback-icon">!</span><div><b>Voice input needs a hand</b><span>{voiceError}</span></div></div>}
        {transcript && <div className="transcript-strip"><span className="transcript-label"><span className="tiny-dot dot-blue"></span> WHAT WE HEARD</span><p>{transcript}</p>{voiceState !== 'success' && <button className="text-button" onClick={createFromText}>Create draft <Icon name="arrow" size={15}/></button>}</div>}
        {draft && <OrderDraft
          draft={draft} productChoices={productChoices} customerChoices={customerChoices} products={products} customers={customers}
          transcript={transcript} command={command} voiceError={voiceError} quickCustomerOpen={quickCustomerOpen} quickCustomerForm={quickCustomerForm}
          onQuickCustomerChange={setQuickCustomerForm} onToggleQuickCustomer={() => setQuickCustomerOpen((open) => !open)} onQuickCustomerSubmit={saveQuickCustomer}
          onUpdate={updateDraft} onSelectProduct={chooseCatalogProduct} onSelectCustomer={selectCustomer}
          onProductBlur={(event) => { const match = matchProductFromText(event.target.value, products); if (match.kind === 'matched') chooseCatalogProduct(match.product); else if (match.kind === 'ambiguous') { setProductChoices(match.choices); setDraft((current) => ({ ...current, productMatchRequired: true })); } }}
          onDiscard={() => { setDraft(null); setVoiceState('idle'); setProductChoices([]); setCustomerChoices([]); }} onReadBack={readBack}
          onStartCorrection={() => { setCommand(''); startListening('correction'); }} onCommandChange={setCommand} onApplyCorrection={applyCorrection} onConfirm={confirmOrder}
        />}
        {activePage === 'Voice Assistant' && <section className="assistant-command-panel">
          <div className="section-heading"><div><span className="eyebrow">LOCAL RULE-BASED ASSISTANT</span><h2>Ask BolOrder</h2><p>Read-only questions run directly. Changes stay pending until you approve them.</p></div><button type="button" className="secondary-button" onClick={() => startListening('command')}><Icon name="mic" size={17}/> Speak a command</button></div>
          <form className="assistant-command-form" onSubmit={(event) => { event.preventDefault(); handleBusinessCommand(businessCommand); }}><label className="sr-only" htmlFor="business-command">Type a business command</label><input id="business-command" value={businessCommand} onChange={(event) => setBusinessCommand(event.target.value)} placeholder="Try “Show today’s pickups” or “Rina paid 500 rupees through UPI”"/><button className="confirm-button">Review command</button></form>
          {commandResult && <p className={`command-result tone-${commandResult.tone}`} role="status">{commandResult.message}</p>}
          {pendingAction && <div className="pending-action-card"><span className="draft-badge"><span/> REVIEW BEFORE APPLYING</span><h3>{pendingAction.type === 'ready' ? `Mark ${pendingAction.order.id} ready for pickup?` : 'Record this customer payment?'}</h3>{pendingAction.type === 'ready' ? <p>{pendingAction.order.customer} · {pendingAction.order.product}</p> : <><label>Order<select value={pendingAction.order?.id || ''} onChange={(event) => setPendingAction((current) => ({ ...current, order: current.orders.find((order) => order.id === event.target.value) || null }))}><option value="">Choose the order</option>{pendingAction.orders.map((order) => <option key={order.id} value={order.id}>{order.id} · {order.product} · ₹{(paymentSummary(order, payments).outstandingPaise / 100).toLocaleString('en-IN')} due</option>)}</select></label><label>Amount (₹)<input type="number" inputMode="decimal" min="0.01" step="0.01" value={Number.isSafeInteger(pendingAction.amountPaise) ? pendingAction.amountPaise / 100 : ''} onChange={(event) => setPendingAction((current) => ({ ...current, amountPaise: event.target.value === '' ? null : rupeesToPaise(event.target.value) }))}/></label><label>Payment method<select value={pendingAction.method || ''} onChange={(event) => setPendingAction((current) => ({ ...current, method: event.target.value }))}><option value="">Choose a method</option><option>Cash</option><option>UPI</option><option>Bank transfer</option><option>Other</option></select></label><p>Review: ₹{(Number.isSafeInteger(pendingAction.amountPaise) ? pendingAction.amountPaise / 100 : 0).toLocaleString('en-IN')} {pendingAction.method ? `via ${pendingAction.method}` : '· choose a method'}</p></>}<div className="module-form-actions"><button className="secondary-button" onClick={() => setPendingAction(null)}>Cancel</button><button className="confirm-button" disabled={pendingAction.type === 'payment' && (!pendingAction.order || !pendingAction.method || !Number.isSafeInteger(pendingAction.amountPaise) || pendingAction.amountPaise < 1)} onClick={approvePendingAction}>Approve &amp; apply</button></div></div>}
          <p className="assistant-examples">Try: “Show today’s pickups” · “Show pending payments” · “Find Rina’s previous orders” · “Mark order number five as ready” · “Rina paid 500 rupees through UPI”</p>
        </section>}
        </>}
        {['Overview', 'Orders'].includes(activePage) && <section className="orders-section"><div className="section-heading"><div><div className="section-title-row"><h2>Your orders</h2><span className="order-count">{filteredOrders.length}</span></div><p>All the little details, in one place.</p></div><div className="order-tools"><label className="search-box"><Icon name="search" size={17}/><span className="sr-only">Search orders</span><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find an order…"/></label></div></div><div className="filter-tabs" role="tablist" aria-label="Filter orders">{['All orders', 'Today', 'Upcoming', 'Preparing', 'Completed', 'Unpaid'].map((item) => <button key={item} role="tab" aria-selected={filter === item || (item === 'All orders' && filter === 'Overview')} className={filter === item || (item === 'All orders' && filter === 'Overview') ? 'filter-active' : ''} onClick={() => navigateTo('Orders', item)}>{item}{item === 'Unpaid' && <span className="filter-dot"></span>}</button>)}</div>
          <div className="order-list">{filteredOrders.length ? filteredOrders.map((order, index) => <article className={`order-row ${recentOrderId === order.id ? 'order-confirmed' : ''}`} key={order.id}>
            <button className="order-primary" onClick={(event) => openEditor(order, event.currentTarget)} aria-label={`View and edit order ${order.id} for ${order.customer}`}><span className={`customer-avatar avatar-${index % 5}`}>{order.customer.split(' ').map((x) => x[0]).slice(0, 2).join('')}</span><span className="order-main"><span className="order-customer-line"><span className="customer-name">{order.customer}</span><span className={`status-pill status-${(order.lifecycleState || order.status).toLowerCase().replaceAll(' ', '-')}`}><i></i>{order.lifecycleState || order.status}</span></span><span className="order-product">{order.quantity} × {order.product}</span><span className="order-id">{order.id}{order.notes ? ` · ${order.notes}` : ''}</span></span></button>
            <div className="order-pickup"><small>PICKUP</small><b>{dateLabel(order.pickup)}</b></div><div className="order-payment"><small>ADVANCE</small><b className={paymentSummary(order, payments).outstandingPaise ? 'payment-pending' : ''}>{money(paymentSummary(order, payments).paidPaise / 100)}</b>{order.totalPaise > 0 && <span>{paymentSummary(order, payments).state}</span>}</div>
            <div className="row-actions"><button className="row-more" aria-label={`Read ${order.customer}'s order aloud`} onClick={() => readBack(order)}><Icon name="volume" size={18}/></button><button className="edit-order-button" onClick={(event) => openEditor(order, event.currentTarget)} aria-label={`Edit ${order.customer}'s order`}><Icon name="edit" size={15}/><span>Edit</span></button></div>
          </article>) : <div className="empty-state"><span className="empty-icon"><Icon name="calendar" size={23}/></span><b>No orders in this view yet</b><p>Try another filter, or add a new order by voice.</p><button className="text-button" onClick={navigateToVoiceCapture}>Add an order <Icon name="arrow" size={15}/></button></div>}</div><div className="list-footer">Showing {filteredOrders.length} {filteredOrders.length === 1 ? 'order' : 'orders'} <span>·</span> Saved on this device</div>
        </section>}
        {['Customers', 'Catalogue', 'Schedule', 'Payments'].includes(activePage) && <WorkspaceModules
          page={activePage} products={products} customers={customers} orders={orders} payments={payments}
          onProductsChange={setProducts} onCustomersChange={setCustomers} onPaymentsChange={savePaymentRecords} onWhatsAppContact={(phone, name) => openWhatsAppPreview(phone, createWhatsAppMessage('contact', { shopName: profile.shopName, customerName: name }))}
          onOpenOrder={(order) => openEditor(order, null)} setToast={setToast}
          initialPaymentOrderId={paymentTargetOrderId} onPaymentTargetConsumed={setPaymentTargetOrderId} workspaceFilter={filter}
          customerSearchQuery={customerSearchQuery} customerSearchArchived={customerSearchArchived} customerSearchNote={customerSearchNote}
          selectedCustomerId={selectedCustomerId} setSelectedCustomerId={setSelectedCustomerId}
        />}
        <footer className="page-footer"><span>Made for the makers of India <b>✳</b></span><span>BolOrder · A little more order, a lot more making.</span></footer>
      </div>
    </main>
    {showProfileSettings && profileForm && <div className={`profile-backdrop ${profileDialogClosing ? 'is-closing' : ''}`} onMouseDown={(event) => !profileDialogClosing && event.target === event.currentTarget && closeProfileSettings()}>
      <section className={`profile-dialog ${profileDialogClosing ? 'is-closing' : ''}`} role="dialog" aria-modal="true" aria-labelledby="profile-settings-title" aria-describedby="profile-settings-description" onKeyDown={keepDrawerFocus}>
        <header className="profile-dialog-header"><div><span className="drawer-eyebrow">YOUR BUSINESS</span><h2 id="profile-settings-title">Profile &amp; settings</h2><p id="profile-settings-description">Your details appear on the dashboard and are saved on this device.</p></div><button type="button" className="icon-button" onClick={closeProfileSettings} aria-label="Close profile settings"><Icon name="close"/></button></header>
        <form className="profile-form" onSubmit={saveProfileSettings} noValidate>
          <label className="form-field">Seller or display name<input autoFocus value={profileForm.sellerName} onChange={(event) => updateProfileField('sellerName', event.target.value)} aria-invalid={Boolean(profileErrors.sellerName)} aria-describedby={profileErrors.sellerName ? 'seller-name-error' : undefined}/>{profileErrors.sellerName && <span className="field-error" id="seller-name-error" role="alert">{profileErrors.sellerName}</span>}</label>
          <label className="form-field">Shop or business name<input value={profileForm.shopName} onChange={(event) => updateProfileField('shopName', event.target.value)} aria-invalid={Boolean(profileErrors.shopName)} aria-describedby={profileErrors.shopName ? 'shop-name-error' : undefined}/>{profileErrors.shopName && <span className="field-error" id="shop-name-error" role="alert">{profileErrors.shopName}</span>}</label>
          <label className="form-field">Business type<input value={profileForm.businessType} onChange={(event) => updateProfileField('businessType', event.target.value)} placeholder="For example, home bakery" aria-invalid={Boolean(profileErrors.businessType)} aria-describedby={profileErrors.businessType ? 'business-type-error' : undefined}/>{profileErrors.businessType && <span className="field-error" id="business-type-error" role="alert">{profileErrors.businessType}</span>}</label>
          <label className="form-field">Preferred language<select value={profileForm.preferredLanguage} onChange={(event) => updateProfileField('preferredLanguage', event.target.value)} aria-invalid={Boolean(profileErrors.preferredLanguage)} aria-describedby={profileErrors.preferredLanguage ? 'preferred-language-error' : undefined}><option value="en-IN">English (India)</option><option value="hi-IN">हिन्दी (Hindi)</option></select>{profileErrors.preferredLanguage && <span className="field-error" id="preferred-language-error" role="alert">{profileErrors.preferredLanguage}</span>}<span className="field-hint">Used for voice input and spoken order readback.</span></label>
          {profileSaveError && <p className="profile-save-error" role="alert">{profileSaveError}</p>}
          <div className="profile-dialog-actions"><button type="button" className="secondary-button" onClick={closeProfileSettings}>Cancel</button><button type="submit" className="confirm-button"><Icon name="check" size={17}/>Save changes</button></div>
        </form>
      </section>
    </div>}
    {editingOrder && editForm && <div className={`drawer-backdrop ${editorClosing ? 'is-closing' : ''}`} onMouseDown={(event) => !editorClosing && event.target === event.currentTarget && closeEditor()}>
      <aside className={`order-drawer ${editorClosing ? 'is-closing' : ''}`} role="dialog" aria-modal="true" aria-labelledby="drawer-title" aria-describedby="drawer-description" onKeyDown={keepDrawerFocus}>
        <header className="drawer-header"><div><span className="drawer-eyebrow">ORDER DETAILS · {editingOrder.id}</span><h2 id="drawer-title">Edit order</h2><p id="drawer-description">Update the order information. Its status will stay {(editingOrder.lifecycleState || editingOrder.status).toLowerCase()}.</p><button type="button" className="drawer-back-button" onClick={closeEditor}>← Back to {activePage === 'Overview' ? 'Overview' : activePage}</button></div><button type="button" className="icon-button drawer-close" onClick={closeEditor} aria-label="Close order details"><Icon name="close"/></button></header>
        <div className="drawer-status"><span className={`status-pill status-${(editingOrder.lifecycleState || editingOrder.status).toLowerCase().replaceAll(' ', '-')}`}><i></i>{editingOrder.lifecycleState || editingOrder.status}</span><span>Saved order status</span></div>
        {editingOrder && drawerStatus !== 'Cancelled' && (drawerWhatsAppKind || drawerPaymentSummary?.outstandingPaise > 0) && <section className="drawer-whatsapp-actions" aria-label="WhatsApp customer messages"><h3>Customer messages</h3><p>Prepare a draft for the seller to review. WhatsApp will not send it automatically.</p><div className="drawer-whatsapp-buttons">{drawerWhatsAppKind && <button type="button" className={drawerWhatsAppKind === 'confirmed' ? 'whatsapp-button' : 'secondary-button'} onClick={() => prepareOrderMessage(drawerWhatsAppKind, editingOrder)}>{drawerWhatsAppKind === 'confirmed' ? 'Send Order on WhatsApp' : drawerWhatsAppKind === 'preparing' ? 'Preparing update' : drawerWhatsAppKind === 'ready' ? 'Ready for pickup' : 'Completed update'}</button>}{drawerPaymentSummary?.outstandingPaise > 0 && <button type="button" className="secondary-button" onClick={() => prepareOrderMessage('payment-reminder', editingOrder)}>Payment reminder</button>}</div></section>}
        {drawerPaymentSummary && <section className="drawer-payment-summary" aria-label="Order payment summary"><h3>Payment summary</h3><dl><div><dt>Order total</dt><dd>{money(drawerPaymentSummary.totalPaise / 100)}</dd></div><div><dt>Amount paid</dt><dd>{money(drawerPaymentSummary.paidPaise / 100)}</dd></div><div><dt>Outstanding</dt><dd>{money(drawerPaymentSummary.outstandingPaise / 100)}</dd></div><div><dt>Payment status</dt><dd>{drawerPaymentSummary.state}</dd></div></dl>{drawerPaymentSummary.outstandingPaise > 0 && (editingOrder.lifecycleState || editingOrder.status) !== 'Cancelled' && <button type="button" className="confirm-button" onClick={() => openPaymentForOrder(editingOrder)}>Record Payment</button>}</section>}
        {validNextStates(editingOrder).length > 0 && <section className="status-change-panel" aria-label="Change order status"><div>{validNextStates(editingOrder).map((nextStatus) => <button className="secondary-button" key={nextStatus} onClick={() => setPendingStatus(nextStatus)}>Move to {nextStatus}</button>)}</div>{pendingStatus && <><p>This will update the saved order and add an activity entry.</p><div className="module-form-actions"><button className="secondary-button" onClick={() => setPendingStatus('')}>Cancel</button><button className="confirm-button" onClick={confirmOrderStatus}>Confirm status change</button></div></>}</section>}
        <section className="order-timeline"><h3>Order activity</h3><ol>{(editingOrder.activity || []).slice().sort((a, b) => String(a.at).localeCompare(String(b.at))).map((event, index) => <li key={`${event.type}-${event.at}-${index}`}>{event.label}<small>{new Date(event.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</small></li>)}</ol></section>
        <form className="edit-form" onSubmit={saveOrderChanges} noValidate>
          <label className="form-field">Customer name<input autoFocus value={editForm.customer} onChange={(event) => updateEditField('customer', event.target.value)} aria-invalid={Boolean(editErrors.customer)} aria-describedby={editErrors.customer ? 'customer-error' : undefined}/>{editErrors.customer && <span className="field-error" id="customer-error" role="alert">{editErrors.customer}</span>}</label>
          <label className="form-field">Product or service<input value={editForm.product} onChange={(event) => updateEditField('product', event.target.value)} aria-invalid={Boolean(editErrors.product)} aria-describedby={editErrors.product ? 'product-error' : undefined}/>{editErrors.product && <span className="field-error" id="product-error" role="alert">{editErrors.product}</span>}</label>
          <div className="form-columns"><label className="form-field">Quantity<input type="number" min="1" step="1" inputMode="numeric" value={editForm.quantity} onChange={(event) => updateEditField('quantity', event.target.value)} aria-invalid={Boolean(editErrors.quantity)} aria-describedby={editErrors.quantity ? 'quantity-error' : undefined}/>{editErrors.quantity && <span className="field-error" id="quantity-error" role="alert">{editErrors.quantity}</span>}</label><label className="form-field">Pickup date<input type="date" value={editForm.pickup} onChange={(event) => updateEditField('pickup', event.target.value)} aria-invalid={Boolean(editErrors.pickup)} aria-describedby={editErrors.pickup ? 'pickup-error' : undefined}/>{editErrors.pickup && <span className="field-error" id="pickup-error" role="alert">{editErrors.pickup}</span>}</label></div>
          <label className="form-field"><span>Total paid so far <span className="currency-label">(₹)</span></span><input type="number" min="0" step="0.01" inputMode="decimal" value={editForm.advance} onChange={(event) => updateEditField('advance', event.target.value)} aria-invalid={Boolean(editErrors.advance)} aria-describedby={editErrors.advance ? 'advance-error' : 'advance-hint'}/>{editErrors.advance ? <span className="field-error" id="advance-error" role="alert">{editErrors.advance}</span> : <span className="field-hint" id="advance-hint">An increase is recorded as an additional payment when you save. Use Payments to review existing entries.</span>}</label>
          <label className="form-field"><span>Notes <span className="optional-label">Optional</span></span><textarea rows="4" value={editForm.notes} onChange={(event) => updateEditField('notes', event.target.value)} placeholder="Sizes, flavours, special requests…"/></label>
          <div className="drawer-footer"><button type="button" className="secondary-button" onClick={closeEditor}>Cancel</button><button type="submit" className="confirm-button"><Icon name="check" size={17}/>Save changes</button></div>
        </form>
      </aside>
    </div>}
    {whatsappPreview && <div className="whatsapp-preview-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setWhatsappPreview(null)}><section className="whatsapp-preview-dialog" role="dialog" aria-modal="true" aria-labelledby="whatsapp-preview-title"><span className="eyebrow">MESSAGE PREVIEW</span><h2 id="whatsapp-preview-title">Review WhatsApp message</h2><p>Recipient: <b>{whatsappPreview.recipient}</b></p><label className="form-field">Message<textarea rows="9" value={whatsappPreview.message} onChange={(event) => setWhatsappPreview((current) => ({ ...current, message: event.target.value }))}/></label><p className="field-hint">This opens WhatsApp with a draft. You must send the message yourself.</p><div className="module-form-actions"><button type="button" className="secondary-button" onClick={() => setWhatsappPreview(null)}>Cancel</button>{(() => { const link = buildWhatsAppLink(whatsappPreview.recipient, whatsappPreview.message); return link.valid ? <a className="confirm-button" href={link.url} target="_blank" rel="noopener noreferrer" onClick={() => setWhatsappPreview(null)}>Open WhatsApp</a> : <button type="button" className="confirm-button" disabled>{link.error}</button>; })()}</div></section></div>}
    {toast && <div className={`toast ${toastClosing ? 'toast-closing' : ''}`} role="status"><span><Icon name="check" size={17}/></span>{toast}</div>}
  </div></MotionConfig></LazyMotion>;
}

export default App;
