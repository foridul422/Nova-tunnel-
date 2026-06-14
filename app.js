import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  increment,
  runTransaction,
  serverTimestamp,
  setDoc
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyA53ff_1_jHgJnv8mpOrV60-YAkYEziGNw",
  authDomain: "my-vpn-admin.firebaseapp.com",
  projectId: "my-vpn-admin",
  storageBucket: "my-vpn-admin.firebasestorage.app",
  messagingSenderId: "905648048611",
  appId: "1:905648048611:web:801236a9cc830c1914f8d6",
  measurementId: "G-RXJC2MMF43"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const configRef = doc(db, "app_config", "main");
const serversCol = collection(db, "servers");
const profilesCol = collection(db, "profiles");

const state = {
  servers: [],
  profiles: [],
  config: { config_version: 0, app_notice: "", force_update: false, minimum_app_version: "" }
};

const $ = (id) => document.getElementById(id);
const els = {
  loginView: $("loginView"),
  appView: $("appView"),
  loginForm: $("loginForm"),
  loginBtn: $("loginBtn"),
  logoutBtn: $("logoutBtn"),
  topbar: $("topbar"),
  toast: $("toast")
};

const titles = {
  home: "Home",
  profiles: "Add Profile",
  servers: "Add Server",
  sshPage: "SSH Server",
  v2rayPage: "V2RAY Server",
  v2rayChoice: "Add V2Ray Server",
  v2rayClipboardPage: "Import from Clipboard"
};

function toast(msg, err = false) {
  els.toast.textContent = msg;
  els.toast.className = `toast show${err ? " err" : ""}`;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { els.toast.className = "toast"; }, 3000);
}

function setBtn(btn, loading, text = "Loading...") {
  if (!btn) return;
  if (loading) {
    btn.dataset.t = btn.textContent;
    btn.textContent = text;
    btn.disabled = true;
  } else {
    btn.textContent = btn.dataset.t || btn.textContent;
    btn.disabled = false;
  }
}

const n = (v) => Number.isFinite(Number(v)) ? Number(v) : 0;
const esc = (v) => String(v ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const ids = (value) => Array.isArray(value) ? [...new Set(value.map(String).filter(Boolean))] : [];

function isHttpUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

const profileIconSpecs = [
  { key: "youtube", label: "YT", a: "#ff0033", b: "#c00024", fg: "#ffffff", aliases: ["youtube", "yt", "youtubepack"] },
  { key: "facebook", label: "f", a: "#1877f2", b: "#0b4fb3", fg: "#ffffff", aliases: ["facebook", "fb"] },
  { key: "messenger", label: "MS", a: "#00b2ff", b: "#006aff", fg: "#ffffff", aliases: ["messenger", "msgr"] },
  { key: "whatsapp", label: "WA", a: "#25d366", b: "#128c7e", fg: "#ffffff", aliases: ["whatsapp", "wa"] },
  { key: "instagram", label: "IG", a: "#feda75", b: "#d62976", fg: "#ffffff", aliases: ["instagram", "insta", "ig"] },
  { key: "tiktok", label: "TT", a: "#111111", b: "#00f2ea", fg: "#ffffff", aliases: ["tiktok", "tik", "tt"] },
  { key: "telegram", label: "TG", a: "#2aabee", b: "#1677a8", fg: "#ffffff", aliases: ["telegram", "tg"] },
  { key: "imo", label: "imo", a: "#1f8fff", b: "#0059c9", fg: "#ffffff", aliases: ["imo"] },
  { key: "twitter", label: "X", a: "#111111", b: "#3a3a3a", fg: "#ffffff", aliases: ["x", "twitter"] },
  { key: "linkedin", label: "in", a: "#0a66c2", b: "#004182", fg: "#ffffff", aliases: ["linkedin", "ln"] },
  { key: "snapchat", label: "SC", a: "#fffc00", b: "#f5d900", fg: "#111111", aliases: ["snapchat", "snap", "sc"] },
  { key: "discord", label: "DC", a: "#5865f2", b: "#3440b8", fg: "#ffffff", aliases: ["discord", "dc"] },
  { key: "reddit", label: "RD", a: "#ff4500", b: "#c73400", fg: "#ffffff", aliases: ["reddit", "rd"] },
  { key: "pinterest", label: "Pin", a: "#e60023", b: "#ad001b", fg: "#ffffff", aliases: ["pinterest", "pin"] },
  { key: "grameenphone", label: "GP", a: "#00a6de", b: "#0076ba", fg: "#ffffff", aliases: ["gp", "grameenphone", "grameen"] },
  { key: "robi", label: "robi", a: "#e30613", b: "#9f111b", fg: "#ffffff", aliases: ["robi"] },
  { key: "ryze", label: "RYZ", a: "#101828", b: "#16db93", fg: "#ffffff", aliases: ["ryze", "ryzesim", "ryze sim"] },
  { key: "airtel", label: "airtel", a: "#ed1b24", b: "#b20f18", fg: "#ffffff", aliases: ["airtel"] },
  { key: "banglalink", label: "BL", a: "#ff7a00", b: "#e23d00", fg: "#ffffff", aliases: ["banglalink", "bl"] },
  { key: "teletalk", label: "TL", a: "#1f9d55", b: "#d8282f", fg: "#ffffff", aliases: ["teletalk", "tl"] },
  { key: "skitto", label: "ski", a: "#ffe000", b: "#6d24ff", fg: "#111111", aliases: ["skitto", "sk"] }
];

const countryOptionsText = "AF:Afghanistan|AX:Aland Islands|AL:Albania|DZ:Algeria|AS:American Samoa|AD:Andorra|AO:Angola|AI:Anguilla|AQ:Antarctica|AG:Antigua and Barbuda|AR:Argentina|AM:Armenia|AW:Aruba|AU:Australia|AT:Austria|AZ:Azerbaijan|BS:Bahamas|BH:Bahrain|BD:Bangladesh|BB:Barbados|BY:Belarus|BE:Belgium|BZ:Belize|BJ:Benin|BM:Bermuda|BT:Bhutan|BO:Bolivia|BQ:Bonaire, Sint Eustatius and Saba|BA:Bosnia and Herzegovina|BW:Botswana|BV:Bouvet Island|BR:Brazil|IO:British Indian Ocean Territory|BN:Brunei|BG:Bulgaria|BF:Burkina Faso|BI:Burundi|CV:Cabo Verde|KH:Cambodia|CM:Cameroon|CA:Canada|KY:Cayman Islands|CF:Central African Republic|TD:Chad|CL:Chile|CN:China|CX:Christmas Island|CC:Cocos Islands|CO:Colombia|KM:Comoros|CG:Congo|CD:Congo DR|CK:Cook Islands|CR:Costa Rica|CI:Cote d'Ivoire|HR:Croatia|CU:Cuba|CW:Curacao|CY:Cyprus|CZ:Czechia|DK:Denmark|DJ:Djibouti|DM:Dominica|DO:Dominican Republic|EC:Ecuador|EG:Egypt|SV:El Salvador|GQ:Equatorial Guinea|ER:Eritrea|EE:Estonia|SZ:Eswatini|ET:Ethiopia|FK:Falkland Islands|FO:Faroe Islands|FJ:Fiji|FI:Finland|FR:France|GF:French Guiana|PF:French Polynesia|TF:French Southern Territories|GA:Gabon|GM:Gambia|GE:Georgia|DE:Germany|GH:Ghana|GI:Gibraltar|GR:Greece|GL:Greenland|GD:Grenada|GP:Guadeloupe|GU:Guam|GT:Guatemala|GG:Guernsey|GN:Guinea|GW:Guinea-Bissau|GY:Guyana|HT:Haiti|HM:Heard Island and McDonald Islands|VA:Vatican City|HN:Honduras|HK:Hong Kong|HU:Hungary|IS:Iceland|IN:India|ID:Indonesia|IR:Iran|IQ:Iraq|IE:Ireland|IM:Isle of Man|IL:Israel|IT:Italy|JM:Jamaica|JP:Japan|JE:Jersey|JO:Jordan|KZ:Kazakhstan|KE:Kenya|KI:Kiribati|KP:North Korea|KR:South Korea|KW:Kuwait|KG:Kyrgyzstan|LA:Laos|LV:Latvia|LB:Lebanon|LS:Lesotho|LR:Liberia|LY:Libya|LI:Liechtenstein|LT:Lithuania|LU:Luxembourg|MO:Macao|MG:Madagascar|MW:Malawi|MY:Malaysia|MV:Maldives|ML:Mali|MT:Malta|MH:Marshall Islands|MQ:Martinique|MR:Mauritania|MU:Mauritius|YT:Mayotte|MX:Mexico|FM:Micronesia|MD:Moldova|MC:Monaco|MN:Mongolia|ME:Montenegro|MS:Montserrat|MA:Morocco|MZ:Mozambique|MM:Myanmar|NA:Namibia|NR:Nauru|NP:Nepal|NL:Netherlands|NC:New Caledonia|NZ:New Zealand|NI:Nicaragua|NE:Niger|NG:Nigeria|NU:Niue|NF:Norfolk Island|MK:North Macedonia|MP:Northern Mariana Islands|NO:Norway|OM:Oman|PK:Pakistan|PW:Palau|PS:Palestine|PA:Panama|PG:Papua New Guinea|PY:Paraguay|PE:Peru|PH:Philippines|PN:Pitcairn|PL:Poland|PT:Portugal|PR:Puerto Rico|QA:Qatar|RE:Reunion|RO:Romania|RU:Russia|RW:Rwanda|BL:Saint Barthelemy|SH:Saint Helena|KN:Saint Kitts and Nevis|LC:Saint Lucia|MF:Saint Martin|PM:Saint Pierre and Miquelon|VC:Saint Vincent and the Grenadines|WS:Samoa|SM:San Marino|ST:Sao Tome and Principe|SA:Saudi Arabia|SN:Senegal|RS:Serbia|SC:Seychelles|SL:Sierra Leone|SG:Singapore|SX:Sint Maarten|SK:Slovakia|SI:Slovenia|SB:Solomon Islands|SO:Somalia|ZA:South Africa|GS:South Georgia and the South Sandwich Islands|SS:South Sudan|ES:Spain|LK:Sri Lanka|SD:Sudan|SR:Suriname|SJ:Svalbard and Jan Mayen|SE:Sweden|CH:Switzerland|SY:Syria|TW:Taiwan|TJ:Tajikistan|TZ:Tanzania|TH:Thailand|TL:Timor-Leste|TG:Togo|TK:Tokelau|TO:Tonga|TT:Trinidad and Tobago|TN:Tunisia|TR:Turkey|TM:Turkmenistan|TC:Turks and Caicos Islands|TV:Tuvalu|UG:Uganda|UA:Ukraine|AE:United Arab Emirates|GB:United Kingdom|US:United States|UM:United States Minor Outlying Islands|UY:Uruguay|UZ:Uzbekistan|VU:Vanuatu|VE:Venezuela|VN:Vietnam|VG:British Virgin Islands|VI:U.S. Virgin Islands|WF:Wallis and Futuna|EH:Western Sahara|YE:Yemen|ZM:Zambia|ZW:Zimbabwe|XK:Kosovo";
const countryOptions = countryOptionsText.split("|").map((item) => {
  const [code, ...nameParts] = item.split(":");
  return { code, name: nameParts.join(":") };
});

function normalizeIconToken(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function profileIconSpec(...values) {
  for (const value of values) {
    const raw = String(value || "").trim().toLowerCase();
    if (!raw || raw.startsWith("http://") || raw.startsWith("https://")) continue;
    const compact = normalizeIconToken(raw);
    const tokens = raw.split(/[^a-z0-9]+/).filter(Boolean);
    for (const spec of profileIconSpecs) {
      for (const alias of spec.aliases) {
        const a = normalizeIconToken(alias);
        const shortAlias = a.length <= 2;
        if (compact === a || tokens.includes(a) || (!shortAlias && compact.includes(a))) return spec;
      }
    }
  }
  return null;
}

function countryNameForCode(code) {
  const normalized = String(code || "").trim().toUpperCase();
  return countryOptions.find((c) => c.code === normalized)?.name || "";
}

function countryCodeForName(name) {
  const normalized = String(name || "").trim().toLowerCase();
  if (!normalized) return "";
  const compact = normalized.replace(/[^a-z0-9]+/g, "");
  const match = countryOptions.find((c) =>
    c.name.toLowerCase() === normalized ||
    c.name.toLowerCase().replace(/[^a-z0-9]+/g, "") === compact
  );
  return match?.code || "";
}

function normalizeCountryCode(value) {
  const normalized = String(value || "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(normalized) ? normalized : "";
}

function populateCountryDatalists() {
  const nameList = $("countryNameOptions");
  const codeList = $("countryCodeOptions");
  if (nameList) {
    nameList.innerHTML = countryOptions
      .map((c) => `<option value="${esc(c.name)}" label="${esc(c.code)}"></option>`)
      .join("");
  }
  if (codeList) {
    codeList.innerHTML = countryOptions
      .map((c) => `<option value="${esc(c.code)}" label="${esc(c.name)}"></option>`)
      .join("");
  }
}

function bindCountryFields(countryId, codeId) {
  const countryEl = $(countryId);
  const codeEl = $(codeId);
  if (!countryEl || !codeEl) return;
  countryEl.addEventListener("change", () => {
    const code = countryCodeForName(countryEl.value);
    if (code && !normalizeCountryCode(codeEl.value)) codeEl.value = code;
  });
  codeEl.addEventListener("change", () => {
    const code = normalizeCountryCode(codeEl.value);
    if (!code) return;
    codeEl.value = code;
    if (!countryEl.value.trim()) countryEl.value = countryNameForCode(code);
  });
}

function countryPayload(countryId, codeId) {
  const code = normalizeCountryCode($(codeId)?.value) || countryCodeForName($(countryId)?.value);
  const country = ($(countryId)?.value || "").trim() || countryNameForCode(code);
  return {
    country,
    flag: code,
    flagCode: code,
    flag_code: code
  };
}

function requireText(id, label) {
  const value = $(id).value.trim();
  if (!value) throw new Error(`${label} required.`);
  return value;
}

function requirePort(id, label = "Port") {
  const value = n($(id).value);
  if (value < 1 || value > 65535) throw new Error(`Valid ${label} required.`);
  return value;
}

function requirePositiveInt(id, label) {
  const value = n($(id).value);
  if (value < 1) throw new Error(`${label} required.`);
  return value;
}

function profileName(p) {
  return p.profileName || p.profile_name || "";
}

function profileSerialNumber(p) {
  return n(p.serialNumber || p.serial_number || p.order || p.sort_order || p.sortOrder);
}

function profileNumber(p) {
  return p.profileNumber || p.profile_number || p.number || p.country_network || "";
}

function profileIconUrl(p) {
  return p.profileIconUrl || p.profile_icon_url || p.imageUrl || p.image_url || p.icon || "";
}

function profileLinkedServerIds(p) {
  return ids(p.linkedServerIds || p.linked_server_ids || p.server_ids);
}

function serverPrimaryProfileId(s) {
  return String(s.profileId || s.profile_id || "general").trim() || "general";
}

function linkedProfileIds(s) {
  const linked = ids(s.linkedProfileIds || s.linked_profile_ids || s.profile_ids);
  const primary = serverPrimaryProfileId(s);
  if (primary && primary !== "general" && !linked.includes(primary)) linked.push(primary);
  return linked;
}

function normalizeSshMode(value) {
  const v = String(value || "").toLowerCase().replace(/[_-]+/g, " ").trim();
  if (v.includes("proxy")) return "SSH Proxy Payload";
  if (v.includes("payload")) return "SSH-Payload";
  return "SSH-SSL";
}

function normalizeV2rayType(value) {
  const v = String(value || "").toLowerCase();
  if (v.includes("trojan")) return "Trojan";
  if (v.includes("vless")) return "VLess";
  return "VMess";
}

function v2rayProtocolValue(value) {
  const type = normalizeV2rayType(value);
  if (type === "Trojan") return "trojan";
  if (type === "VLess") return "vless";
  return "vmess";
}

function profileLinkPayload(selectedProfileIds) {
  const linked = ids(selectedProfileIds);
  const primaryProfileId = linked[0] || "general";
  return {
    profileId: primaryProfileId,
    profile_id: primaryProfileId,
    linkedProfileIds: linked,
    linked_profile_ids: linked,
    profile_ids: linked
  };
}

function detectServerType(s) {
  const explicit = String(s.serverType || s.server_type || "").toLowerCase();
  const protocol = String(s.protocol || "").toLowerCase();
  const share = String(s.payload || s.shareLink || s.link || s.url || s.v2rayLink || "").toLowerCase();
  if (explicit === "ssh" || protocol === "ssh") return "ssh";
  if (explicit === "v2ray" || protocol.includes("v2ray") || protocol.includes("vless") || protocol.includes("vmess") || protocol.includes("trojan")) return "v2ray";
  if (share.startsWith("vless://") || share.startsWith("vmess://") || share.startsWith("trojan://")) return "v2ray";
  return "";
}

function serverLabel(s) {
  const type = detectServerType(s);
  if (type === "ssh") {
    const mode = s.sshMode || normalizeSshMode(s.ssh_mode || s.ssh_type);
    return `${mode} - ${s.host || "No host"}`;
  }
  if (type === "v2ray") {
    const v2Type = s.v2rayType || normalizeV2rayType(s.v2ray_protocol || s.protocol);
    return `${v2Type} - Port ${s.port || "-"}`;
  }
  return s.id || "Server";
}

function displayServerDetail(s) {
  const type = detectServerType(s);
  if (type === "ssh") {
    const parts = [s.host || "-", s.port ? `Port ${s.port}` : "", s.user || s.username ? `User ${s.user || s.username}` : ""].filter(Boolean);
    return parts.join(" | ");
  }
  const parts = [s.uid || s.uuid ? `UID ${s.uid || s.uuid}` : "", s.network ? `Network ${s.network}` : "", s.tls ? `TLS ${s.tls}` : ""].filter(Boolean);
  return parts.join(" | ") || "-";
}

async function ensureConfig() {
  const snap = await getDoc(configRef);
  if (snap.exists()) return snap.data();
  const base = { config_version: 0, app_notice: "", force_update: false, minimum_app_version: "", updated_at: serverTimestamp() };
  await setDoc(configRef, base);
  return base;
}

async function bumpVersion(tx) {
  tx.set(configRef, { config_version: increment(1), updated_at: serverTimestamp() }, { merge: true });
}

async function withVersion(writer) {
  await runTransaction(db, async (tx) => {
    await writer(tx);
    await bumpVersion(tx);
  });
  await loadAll();
}

async function loadAll() {
  const [cfg, srvSnap, proSnap] = await Promise.all([
    ensureConfig(),
    getDocs(serversCol),
    getDocs(profilesCol)
  ]);
  state.config = {
    config_version: n(cfg.config_version),
    app_notice: cfg.app_notice || "",
    force_update: !!cfg.force_update,
    minimum_app_version: cfg.minimum_app_version || ""
  };
  state.servers = srvSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  state.profiles = proSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  state.profiles.sort((a, b) => {
    const aOrder = profileSerialNumber(a) || Number.MAX_SAFE_INTEGER;
    const bOrder = profileSerialNumber(b) || Number.MAX_SAFE_INTEGER;
    return aOrder - bOrder || profileName(a).localeCompare(profileName(b));
  });
  state.servers.sort((a, b) => serverLabel(a).localeCompare(serverLabel(b)));
  renderAll();
}

function showScreen(id) {
  document.querySelectorAll(".screen").forEach((x) => x.classList.toggle("show", x.id === id));
  $("title").textContent = titles[id] || "Admin";
  els.topbar.classList.toggle("hidden", id === "home");
  $("homeBtn").classList.toggle("hidden", id === "home");
}

function setVisible(id, visible) {
  const el = $(id);
  if (el) el.classList.toggle("hidden", !visible);
}

function selectedCheckboxValues(containerId) {
  const container = $(containerId);
  if (!container) return [];
  return [...container.querySelectorAll("input[type='checkbox']:checked")].map((x) => x.value);
}

function renderProfileCheckboxes(containerId, selected = []) {
  const chosen = new Set(ids(selected));
  const container = $(containerId);
  if (!container) return;
  if (!state.profiles.length) {
    container.innerHTML = `<div class="empty">No profiles found.</div>`;
    return;
  }
  container.innerHTML = state.profiles.map((p) => `
    <label class="check-row">
      <input type="checkbox" value="${esc(p.id)}" ${chosen.has(p.id) ? "checked" : ""}>
      <span>${esc(profileName(p) || "Unnamed")} <small>Serial ${esc(profileSerialNumber(p) || "-")}</small></span>
    </label>
  `).join("");
}

function renderServerCheckboxes(containerId, selected = []) {
  const chosen = new Set(ids(selected));
  const container = $(containerId);
  if (!container) return;
  const servers = state.servers.filter((s) => ["ssh", "v2ray"].includes(detectServerType(s)));
  container.innerHTML = servers.length ? servers.map((s) => `
    <label class="check-row">
      <input type="checkbox" value="${esc(s.id)}" ${chosen.has(s.id) ? "checked" : ""}>
      <span>${esc(serverLabel(s))} <small>${esc(displayServerDetail(s))}</small></span>
    </label>
  `).join("") : `<div class="empty">No SSH or V2Ray servers found.</div>`;
}

function syncProfilesForServer(tx, serverId, selectedProfileIds) {
  const selected = new Set(ids(selectedProfileIds));
  state.profiles.forEach((profile) => {
    const next = profileLinkedServerIds(profile).filter((id) => id !== serverId);
    if (selected.has(profile.id)) next.push(serverId);
    const linkedServerIds = [...new Set(next)];
    tx.set(doc(db, "profiles", profile.id), {
      linkedServerIds,
      linked_server_ids: linkedServerIds,
      server_ids: linkedServerIds
    }, { merge: true });
  });
}

function syncServersForProfile(tx, profileId, selectedServerIds) {
  const selected = new Set(ids(selectedServerIds));
  state.servers.forEach((server) => {
    if (!["ssh", "v2ray"].includes(detectServerType(server))) return;
    const next = linkedProfileIds(server).filter((id) => id !== profileId);
    if (selected.has(server.id)) next.push(profileId);
    const linkedProfileIds = [...new Set(next)];
    const currentPrimary = serverPrimaryProfileId(server);
    const primaryProfileId = selected.has(server.id)
      ? profileId
      : (currentPrimary === profileId ? (linkedProfileIds[0] || "general") : currentPrimary);
    tx.set(doc(db, "servers", server.id), {
      profileId: primaryProfileId,
      profile_id: primaryProfileId,
      linkedProfileIds,
      linked_profile_ids: linkedProfileIds,
      profile_ids: linkedProfileIds
    }, { merge: true });
  });
}

function renderAll() {
  // Removed link rendering
}

function resetProfileForm() {
  $("profileForm").reset();
  $("profileDocId").value = "";
  $("profileFormTitle").textContent = "Add Profile";
}

function openProfileForm(profile = null) {
  resetProfileForm();
  if (profile) {
    $("profileDocId").value = profile.id;
    $("profileName").value = profileName(profile);
    $("profileSerialNumber").value = profileSerialNumber(profile);
    $("profileIconUrl").value = profileIconUrl(profile);
    $("profileFormTitle").textContent = "Edit Profile";
}

function buildProfileData(existing) {
  const profileNameValue = requireText("profileName", "Profile Name");
  const serialNumber = requirePositiveInt("profileSerialNumber", "Serial Number");
  const profileIcon = requireText("profileIconUrl", "Profile Icon");
  const linkedServerIds = selectedCheckboxValues("profileServerLinks");
  const data = {
    profileName: profileNameValue,
    profile_name: profileNameValue,
    profileIconUrl: profileIcon,
    profile_icon_url: profileIcon,
    imageUrl: profileIcon,
    image_url: profileIcon,
    icon: profileIcon,
    active: true,
    status: "active",
    order: serialNumber,
    sort_order: serialNumber,
    serialNumber,
    serial_number: serialNumber
  };
  const existingProfileId = existing?.profileId || existing?.profile_id;
  if (existingProfileId) {
    data.profileId = existingProfileId;
    data.profile_id = existingProfileId;
  }
  return data;
}

function updateSshFields() {
  const mode = $("sshMode").value;
  const ssl = mode === "SSH-SSL";
  const payload = mode === "SSH-Payload";
  const proxy = mode === "SSH Proxy Payload";
  setVisible("sshPortWrap", true);
  setVisible("sshSniWrap", ssl);
  setVisible("sshPayloadWrap", payload || proxy);
  setVisible("sshProxyPortWrap", proxy);
  $("sshPort").required = true;
  $("sshSni").required = ssl;
  $("sshPayload").required = payload || proxy;
  $("sshProxyPort").required = proxy;
}

function resetSshForm() {
  $("sshForm").reset();
  $("sshDocId").value = "";
  $("sshMode").value = "SSH-SSL";
  $("sshFormTitle").textContent = "SSH Server";
  updateSshFields();
}

function buildSshPayload(existing) {
  const mode = $("sshMode").value;
  const host = requireText("sshHost", "Host");
  const port = requirePort("sshPort");
  const username = requireText("sshUser", "User");
  const password = requireText("sshPassword", "Password");
  const selectedProfiles = selectedCheckboxValues("sshProfileLinks");
  const data = {
    serverType: "ssh",
    server_type: "ssh",
    protocol: "ssh",
    serverProtocol: "ssh",
    sshMode: mode,
    ssh_mode: mode,
    ssh_type: mode,
    tunnelType: mode,
    tunnel_type: mode,
    network_type: mode,
    ...countryPayload("sshCountry", "sshFlagCode"),
    server_name: `${mode} - ${host}`,
    name: `${mode} - ${host}`,
    host,
    address: host,
    server: host,
    port,
    user: username,
    username,
    password,
    active: true,
    status: "active"
  };
  if (mode === "SSH-SSL") {
    const sni = requireText("sshSni", "SNI");
    data.sni = sni;
    data.SNI = sni;
  }
  if (mode === "SSH-Payload") {
    data.payload = requireText("sshPayload", "Payload");
  }
  if (mode === "SSH Proxy Payload") {
    data.payload = requireText("sshPayload", "Payload");
    const proxy = requireText("sshProxyPort", "Proxy:Port");
    data.proxy = proxy;
    data.Proxy = proxy;
    data.proxyPort = proxy;
  }
  return data;
}

function fillSshForm(s) {
  resetSshForm();
  $("sshDocId").value = s.id;
  $("sshMode").value = s.sshMode || normalizeSshMode(s.ssh_mode || s.ssh_type);
  const sshFlag = normalizeCountryCode(s.flagCode || s.flag_code || s.flag);
  $("sshCountry").value = s.country || countryNameForCode(sshFlag);
  $("sshFlagCode").value = sshFlag;
  $("sshHost").value = s.host || "";
  $("sshPort").value = s.port || "";
  $("sshUser").value = s.user || s.username || "";
  $("sshPassword").value = s.password || "";
  $("sshSni").value = s.sni || "";
  $("sshPayload").value = s.payload || s.config || "";
  $("sshProxyPort").value = s.proxyPort || [s.proxy_host, s.proxy_port].filter(Boolean).join(":");
  $("sshFormTitle").textContent = "Edit SSH Server";
  updateSshFields();
  showScreen("sshPage");
}

function updateV2rayFields() {
  const ws = $("v2rayNetwork").value === "WS";
  const tls = $("v2rayTls").value === "TLS";
  setVisible("v2rayPathWrap", ws);
  setVisible("v2raySniWrap", tls);
  $("v2rayPath").required = ws;
  $("v2raySni").required = tls;
}

function resetV2rayForm() {
  $("v2rayForm").reset();
  $("v2rayDocId").value = "";
  $("v2rayType").value = "VMess";
  $("v2rayNetwork").value = "WS";
  $("v2rayTls").value = "TLS";
  $("v2rayFormTitle").textContent = "V2RAY Server";
  updateV2rayFields();
}

function buildV2rayPayload() {
  const v2rayType = $("v2rayType").value;
  const protocol = v2rayProtocolValue(v2rayType);
  const host = requireText("v2rayHost", "Host");
  const uid = requireText("v2rayUid", v2rayType === "Trojan" ? "Password" : "UID");
  const network = $("v2rayNetwork").value;
  const tls = $("v2rayTls").value;
  const selectedProfiles = selectedCheckboxValues("v2rayProfileLinks");
  const data = {
    serverType: "v2ray",
    server_type: "v2ray",
    protocol,
    serverProtocol: protocol,
    v2rayType,
    v2ray_protocol: protocol,
    ...countryPayload("v2rayCountry", "v2rayFlagCode"),
    server_name: `${v2rayType} - ${host}`,
    name: `${v2rayType} - ${host}`,
    host,
    address: host,
    server: host,
    port: requirePort("v2rayPort"),
    uid,
    uuid: uid,
    id: uid,
    userId: uid,
    username: uid,
    network,
    network_type: network,
    tls,
    security: tls === "TLS" ? "tls" : "none",
    active: true,
    status: "active"
  };
  if (protocol === "trojan") {
    data.password = uid;
    data.trojanPassword = uid;
    data.trojan_password = uid;
  }
  if (data.network === "WS") data.path = requireText("v2rayPath", "Path");
  if (data.tls === "TLS") data.sni = requireText("v2raySni", "SNI");
  return data;
}

function fillV2rayForm(s) {
  resetV2rayForm();
  $("v2rayDocId").value = s.id;
  $("v2rayType").value = s.v2rayType || normalizeV2rayType(s.v2ray_protocol || s.protocol);
  const v2rayFlag = normalizeCountryCode(s.flagCode || s.flag_code || s.flag);
  $("v2rayCountry").value = s.country || countryNameForCode(v2rayFlag);
  $("v2rayFlagCode").value = v2rayFlag;
  $("v2rayHost").value = s.host || s.address || s.server || "";
  $("v2rayPort").value = s.port || "";
  $("v2rayUid").value = s.uid || s.uuid || "";
  $("v2rayNetwork").value = String(s.network || s.network_type || "WS").toUpperCase() === "TCP" ? "TCP" : "WS";
  $("v2rayTls").value = s.tls === "Non-TLS" || s.tls === false ? "Non-TLS" : "TLS";
  $("v2rayPath").value = s.path || "";
  $("v2raySni").value = s.sni || "";
  $("v2rayFormTitle").textContent = "Edit V2RAY Server";
  updateV2rayFields();
  showScreen("v2rayPage");
}

async function saveProfile(e) {
  e.preventDefault();
  setBtn($("saveProfileBtn"), true, "Saving...");
  try {
    const id = $("profileDocId").value.trim();
    const existing = id ? state.profiles.find((p) => p.id === id) : null;
    const ref = id ? doc(db, "profiles", id) : doc(profilesCol);
    const data = buildProfileData(existing);
    await withVersion(async (tx) => {
      tx.set(ref, data);
    });
    resetProfileForm();
    toast("Profile saved.");
  } catch (err) {
    toast(err.message || "Save failed", true);
  } finally {
    setBtn($("saveProfileBtn"), false);
  }
}

async function saveSsh(e) {
  e.preventDefault();
  setBtn($("saveSshBtn"), true, "Saving...");
  try {
    const id = $("sshDocId").value.trim();
    const existing = id ? state.servers.find((s) => s.id === id) : null;
    const ref = id ? doc(db, "servers", id) : doc(serversCol);
    const data = buildSshPayload(existing);
    await withVersion(async (tx) => {
      tx.set(ref, data);
    });
    resetSshForm();
    toast("SSH server saved.");
  } catch (err) {
    toast(err.message || "Save failed", true);
  } finally {
    setBtn($("saveSshBtn"), false);
  }
}

async function saveV2ray(e) {
  e.preventDefault();
  setBtn($("saveV2rayBtn"), true, "Saving...");
  try {
    const id = $("v2rayDocId").value.trim();
    const ref = id ? doc(db, "servers", id) : doc(serversCol);
    const data = buildV2rayPayload();
    await withVersion(async (tx) => {
      tx.set(ref, data);
    });
    resetV2rayForm();
    toast("V2RAY server saved.");
  } catch (err) {
    toast(err.message || "Save failed", true);
  } finally {
    setBtn($("saveV2rayBtn"), false);
  }
}

els.loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  setBtn(els.loginBtn, true, "Logging in...");
  try {
    await signInWithEmailAndPassword(auth, $("loginEmail").value.trim(), $("loginPassword").value);
  } catch (err) {
    toast(err.message || "Login failed", true);
  } finally {
    setBtn(els.loginBtn, false);
  }
});

els.logoutBtn.addEventListener("click", async () => { await signOut(auth); });
$("homeBtn").addEventListener("click", () => showScreen("home"));
$("openProfilesBtn").addEventListener("click", () => {
  resetProfileForm();
  showScreen("profiles");
});
$("openServersBtn").addEventListener("click", () => showScreen("servers"));
$("openSshBtn").addEventListener("click", () => { resetSshForm(); showScreen("sshPage"); });
$("openV2rayBtn").addEventListener("click", () => { showScreen("v2rayChoice"); });

if ($("openV2rayCustomBtn")) {
  $("openV2rayCustomBtn").addEventListener("click", () => { resetV2rayForm(); showScreen("v2rayPage"); });
}
if ($("openV2rayClipboardBtn")) {
  $("openV2rayClipboardBtn").addEventListener("click", () => { 
    if ($("v2rayClipboardForm")) $("v2rayClipboardForm").reset();
    showScreen("v2rayClipboardPage"); 
  });
}

function parseV2rayLink(link) {
  let data = { active: true, status: "active", serverType: "v2ray", server_type: "v2ray" };
  try {
    let type = "";
    if (link.startsWith("vmess://")) {
      const decoded = JSON.parse(atob(link.substring(8)));
      type = "VMess";
      data.protocol = "vmess";
      data.host = decoded.add;
      data.port = Number(decoded.port);
      data.uid = decoded.id;
      data.network = String(decoded.net || "ws").toUpperCase();
      data.tls = decoded.tls === "tls" ? "TLS" : "Non-TLS";
      data.path = decoded.path || "";
      data.sni = decoded.sni || "";
    } else if (link.startsWith("vless://") || link.startsWith("trojan://")) {
      type = link.startsWith("vless://") ? "VLess" : "Trojan";
      const u = new URL(link);
      data.protocol = type.toLowerCase();
      data.uid = decodeURIComponent(u.username);
      data.host = u.hostname;
      data.port = Number(u.port);
      data.network = String(u.searchParams.get("type") || "ws").toUpperCase();
      data.tls = u.searchParams.get("security") === "tls" ? "TLS" : "Non-TLS";
      data.path = decodeURIComponent(u.searchParams.get("path") || "");
      data.sni = u.searchParams.get("sni") || "";
    } else {
      throw new Error("Must start with vmess://, vless://, or trojan://");
    }
    
    data.v2rayType = type;
    data.name = `${type} - ${data.host}`;
    data.serverProtocol = data.protocol;
    data.v2ray_protocol = data.protocol;
    data.server_name = data.name;
    data.address = data.host;
    data.server = data.host;
    data.uuid = data.uid;
    data.id = data.uid;
    data.userId = data.uid;
    data.username = data.uid;
    data.network_type = data.network;
    data.security = data.tls === "TLS" ? "tls" : "none";
    if (type === "Trojan") {
      data.password = data.uid;
      data.trojanPassword = data.uid;
      data.trojan_password = data.uid;
    }
  } catch(e) {
    throw new Error("Failed to parse link: " + e.message);
  }
  return data;
}

if ($("v2rayClipboardForm")) {
  $("v2rayClipboardForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const link = $("v2rayClipboardInput").value.trim();
    if(!link) return;
    setBtn($("saveV2rayClipboardBtn"), true, "Importing...");
    try {
      const data = parseV2rayLink(link);
      const ref = doc(serversCol);
      await withVersion(async (tx) => {
        tx.set(ref, data);
      });
      $("v2rayClipboardForm").reset();
      toast("V2RAY server imported.");
      showScreen("home");
    } catch(err) {
      toast(err.message || "Import failed", true);
    } finally {
      setBtn($("saveV2rayClipboardBtn"), false);
    }
  });
}

$("profileForm").addEventListener("submit", saveProfile);

$("sshMode").addEventListener("change", updateSshFields);
$("v2rayNetwork").addEventListener("change", updateV2rayFields);
$("v2rayTls").addEventListener("change", updateV2rayFields);
$("sshForm").addEventListener("submit", saveSsh);
$("v2rayForm").addEventListener("submit", saveV2ray);
populateCountryDatalists();
bindCountryFields("sshCountry", "sshFlagCode");
bindCountryFields("v2rayCountry", "v2rayFlagCode");

updateSshFields();
updateV2rayFields();

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    els.appView.classList.add("hidden");
    els.loginView.classList.remove("hidden");
    showScreen("home");
    return;
  }
  els.loginView.classList.add("hidden");
  els.appView.classList.remove("hidden");
  showScreen("home");
  try {
    await loadAll();
  } catch (err) {
    toast(err.message || "Load failed", true);
  }
});
