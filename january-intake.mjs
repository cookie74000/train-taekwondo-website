import { availabilityState, ageOnDate, eligibleForClass, programmeMatches } from './january-availability.mjs';
import { validateContactFields } from './january-form.mjs';

const form = document.getElementById('intake-form');
const programme = document.getElementById('programme');
const classSelect = document.getElementById('preferred_class');
const dob = document.getElementById('student_dob');
const programmeFilter = document.getElementById('programme-filter');
const townFilter = document.getElementById('town-filter');
const cards = [...document.querySelectorAll('.class-card')];
const formMessage = document.getElementById('form-message');
const classHelp = document.getElementById('class-help');
const submitButton = document.getElementById('submit-button');
const classes = cards.map(card => ({
  id: card.dataset.classId, programme: card.dataset.programme, town: card.dataset.town,
  label: card.dataset.label, minAge: Number(card.dataset.minAge),
  maxAge: card.dataset.maxAge ? Number(card.dataset.maxAge) : null,
  remaining: null, checkedAt: null
}));
let selectedItem = null;
let sending = false;
const endpoint = 'https://tkddash-iamcuj9t.manus.space/api/cm-contact';
const intakeReference = '2027-01-01';

function track(name, fields = {}) {
  if (typeof window.gtag === 'function') window.gtag('event', name, { event_category: 'January 2027 intake', ...fields });
}
function updateFilters() {
  let visible = 0;
  cards.forEach(card => {
    card.hidden = !(programmeMatches({ programme: card.dataset.programme }, programmeFilter.value) &&
      (townFilter.value === 'all' || card.dataset.town === townFilter.value));
    if (!card.hidden) visible++;
  });
  document.getElementById('result-count').textContent = `${visible} matching weekly ${visible === 1 ? 'class' : 'classes'}`;
  document.getElementById('no-results').hidden = visible !== 0;
}
function showSelection() {
  selectedItem = classes.find(item => item.id === classSelect.value) || null;
  const box = document.getElementById('selection-summary');
  box.hidden = !selectedItem;
  const state = selectedItem ? availabilityState(selectedItem) : null;
  if (selectedItem) box.textContent = `${selectedItem.label} — ${state.label}. ${state.kind === 'full' ? 'This is a waiting-list request.' : 'Gavin will confirm availability and your taster date.'}`;
  submitButton.textContent = state?.kind === 'full' ? 'Request a waiting-list place' : 'Request my free taster';
  updateAgeValidation();
}
function updateClassChoices(preselect = '') {
  const options = classes.filter(item => programmeMatches(item, programme.value));
  classSelect.replaceChildren(new Option(programme.value ? 'Choose your venue and time' : 'Choose a programme first', ''));
  classSelect.options[0].disabled = true;
  options.forEach(item => {
    const state = availabilityState(item);
    classSelect.add(new Option(`${item.label}${state.kind === 'full' ? ' · Waiting list' : ''}`, item.id));
  });
  classSelect.disabled = !programme.value;
  if (preselect && options.some(item => item.id === preselect)) classSelect.value = preselect;
  classHelp.textContent = programme.value ? `${options.length} matching classes. Full classes accept waiting-list enquiries.` : 'Choose a programme to see matching classes.';
  showSelection();
}
function updateAgeValidation() {
  const age = ageOnDate(dob.value, intakeReference);
  const help = document.getElementById('age-help');
  dob.setCustomValidity('');
  help.textContent = age === null ? 'Used to match the student to an age-appropriate class.' : `Age at 1 January 2027: ${age}.`;
  if (dob.value && age === null) dob.setCustomValidity('Please enter a valid date of birth before January 2027.');
  if (dob.value && age !== null && selectedItem && !eligibleForClass(selectedItem, programme.value, dob.value, intakeReference)) {
    const min = programme.value === 'junior' ? 6 : selectedItem.minAge;
    const range = selectedItem.maxAge ? `${min}–${selectedItem.maxAge}` : `${min}+`;
    dob.setCustomValidity(`This class is for ages ${range}. Please choose another class or contact Gavin to discuss the right fit.`);
    help.textContent = `This class is for ages ${range}. A birthday during January? Contact Gavin and we'll help.`;
  }
}
function chooseClass(id) {
  const item = classes.find(candidate => candidate.id === id);
  if (!item) return;
  programme.value = item.programme;
  updateClassChoices(id);
  document.getElementById('book').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  classSelect.focus({ preventScroll: true });
  track('select_class', { class_id: id, programme: item.programme });
}
function paintAvailability() {
  let verified = 0;
  cards.forEach(card => {
    const item = classes.find(candidate => candidate.id === card.dataset.classId);
    const state = availabilityState(item);
    const status = card.querySelector('.status');
    status.textContent = state.label;
    status.dataset.state = state.kind;
    const button = card.querySelector('[data-choose]');
    button.textContent = state.cta;
    button.setAttribute('aria-label', `${state.cta}: ${item.label}`);
    if (state.kind !== 'unknown') verified++;
  });
  document.getElementById('availability-note').textContent = verified ?
    'Dated availability snapshots are shown where confirmed. Places are confirmed by Gavin, not reserved by this form.' :
    'Ask about January availability. Gavin confirms the remaining places and your taster date for each class.';
  const timestamps = classes.filter(item => availabilityState(item).kind !== 'unknown').map(item => Date.parse(item.checkedAt));
  const snapshot = document.getElementById('snapshot-note');
  snapshot.textContent = timestamps.length ? `Manual availability update: ${new Date(Math.max(...timestamps)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. Not a live booking feed.` : 'Availability is confirmed personally — no place is reserved until we confirm.';
  updateClassChoices(classSelect.value);
}

programmeFilter.addEventListener('change', updateFilters);
townFilter.addEventListener('change', updateFilters);
programme.addEventListener('change', () => updateClassChoices());
classSelect.addEventListener('change', showSelection);
dob.addEventListener('input', updateAgeValidation);
['parent_name', 'student_name', 'phone'].forEach(id => {
  document.getElementById(id).addEventListener('input', event => event.target.setCustomValidity(''));
});
dob.max = new Date().toISOString().slice(0, 10);
document.querySelectorAll('[data-choose]').forEach(button => button.addEventListener('click', event => {
  event.preventDefault();
  chooseClass(button.dataset.choose);
}));
document.querySelectorAll('[data-filter-programme]').forEach(link => link.addEventListener('click', () => {
  programmeFilter.value = link.dataset.filterProgramme;
  townFilter.value = 'all';
  updateFilters();
}));

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (sending) return;
  const contact = validateContactFields(Object.fromEntries(new FormData(form)));
  ['parent_name', 'student_name', 'phone'].forEach(id => {
    document.getElementById(id).setCustomValidity(contact.errors[id] || '');
  });
  if (!form.reportValidity() || !selectedItem) return;
  const state = availabilityState(selectedItem);
  const waiting = state.kind === 'full';
  const data = new FormData(form);
  const parentName = String(data.get('parent_name') || '').trim();
  const parts = parentName.split(/\s+/);
  const forename = parts.shift() || parentName;
  const surname = parts.join(' ') || 'Not provided';
  const [year, month, day] = dob.value.split('-');
  const dateOfBirth = `${day}/${month}/${year}`;
  const programmeName = programme.options[programme.selectedIndex].text;
  const age = ageOnDate(dob.value, intakeReference);
  const params = new URLSearchParams(location.search);
  const utm = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].map(key => params.has(key) ? `${key}: ${params.get(key).slice(0, 180)}` : '').filter(Boolean).join('; ');
  const payload = {
    Forenames: forename, Surname: surname, Email: String(data.get('email') || '').trim(),
    Mobile: String(data.get('phone') || '').trim(), MemberName: String(data.get('student_name') || '').trim(),
    DateOfBirth: dateOfBirth, ParentSurname: surname,
    Message: `January 2027 new student intake. ${waiting ? 'WAITING-LIST REQUEST' : 'FREE TASTER ENQUIRY'}. Programme: ${programmeName}. Preferred class: ${selectedItem.label}. Student DOB: ${dateOfBirth}. Age at 1 January 2027: ${age}. Displayed availability: ${state.label}. No reservation promised. Contact consent given. Source: January intake landing page. ${utm}`
  };
  sending = true;
  submitButton.disabled = true;
  submitButton.textContent = 'Sending your enquiry…';
  formMessage.hidden = true;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: controller.signal });
    if (!response.ok) throw new Error('Submission failed');
    const result = await response.json();
    if (result.success !== true) throw new Error('Submission not confirmed');
    form.hidden = true;
    const success = document.getElementById('form-success');
    document.getElementById('success-title').textContent = waiting ? 'Your waiting-list enquiry has been sent.' : 'Your taster enquiry has been sent.';
    document.getElementById('success-copy').textContent = waiting ? 'Gavin will be in touch about the waiting list and any suitable alternatives. This does not reserve a place or guarantee when a space will become available.' : 'Gavin will be in touch to confirm the remaining places and your January taster date. Your place is not reserved until confirmed.';
    success.hidden = false;
    success.focus();
    track('generate_lead', { class_id: selectedItem.id, enquiry_type: waiting ? 'waiting_list' : 'free_taster' });
  } catch (error) {
    formMessage.textContent = error.name === 'AbortError' ? 'We could not confirm receipt before the connection timed out. Please call 07833 665905 or WhatsApp us to check before sending again. Your details are still here.' : 'Your enquiry could not be confirmed. Your details are still here — please try again or call 07833 665905.';
    formMessage.hidden = false;
    submitButton.disabled = false;
    submitButton.textContent = waiting ? 'Request a waiting-list place' : 'Request my free taster';
    sending = false;
  } finally { clearTimeout(timer); }
});

updateFilters();
updateClassChoices();
submitButton.disabled = false;
document.getElementById('form-loading').hidden = true;
fetch('./january-classes.json', { cache: 'no-store' }).then(response => {
  if (!response.ok) throw new Error('Availability unavailable');
  return response.json();
}).then(config => {
  if (!Array.isArray(config.classes)) return;
  config.classes.forEach(snapshot => {
    const item = classes.find(candidate => candidate.id === snapshot.id);
    if (item) Object.assign(item, { remaining: snapshot.remaining, checkedAt: snapshot.checkedAt, capacity: snapshot.capacity });
  });
  paintAvailability();
}).catch(() => paintAvailability());
