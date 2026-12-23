import { availabilityState, ageOnDate, eligibleForClass, programmeMatches, isWaitingList, intakeDatesFor, referenceDateFor, formatIntakeDate } from './january-availability.mjs?v=20261223';
import { validateContactFields } from './january-form.mjs';

const form = document.getElementById('intake-form');
const programme = document.getElementById('programme');
const classSelect = document.getElementById('preferred_class');
const dateSelect = document.getElementById('preferred_date');
const dateField = document.getElementById('date-field');
const dateHelp = document.getElementById('date-help');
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
  remaining: card.dataset.remaining === '' ? null : Number(card.dataset.remaining),
  checkedAt: card.dataset.checkedAt, expiresAt: card.dataset.expiresAt,
  capacity: card.dataset.capacity ? Number(card.dataset.capacity) : null,
  intakeDates: card.dataset.intakeDates ? card.dataset.intakeDates.split(',') : [],
  upcoming: card.dataset.upcoming === 'true', startMonth: card.dataset.startMonth
}));
let selectedItem = null;
let sending = false;
const endpoint = 'https://tkddash-iamcuj9t.manus.space/api/cm-contact';

function track(name, fields = {}) {
  if (typeof window.gtag === 'function') window.gtag('event', name, { event_category: 'January 2027 intake', ...fields });
}
function updateFilters() {
  let january = 0;
  let upcoming = 0;
  cards.forEach(card => {
    card.hidden = !(programmeMatches({ programme: card.dataset.programme }, programmeFilter.value) &&
      (townFilter.value === 'all' || card.dataset.town === townFilter.value));
    if (!card.hidden) card.dataset.upcoming === 'true' ? upcoming++ : january++;
  });
  document.getElementById('result-count').textContent = `${january} January ${january === 1 ? 'class' : 'classes'}${upcoming ? ' + 1 new March class (waiting list)' : ''}`;
  document.getElementById('no-results').hidden = january + upcoming !== 0;
}
function updateDateChoices() {
  const previous = dateSelect.value;
  const dates = intakeDatesFor(selectedItem);
  const waiting = selectedItem && isWaitingList(selectedItem);
  dateField.hidden = !selectedItem || waiting;
  dateSelect.disabled = !selectedItem || waiting;
  dateSelect.required = Boolean(selectedItem && !waiting && dates.length);
  dateSelect.replaceChildren(new Option('Choose a preferred intake date', ''));
  dateSelect.options[0].disabled = true;
  dates.forEach(date => dateSelect.add(new Option(formatIntakeDate(date), date)));
  if (dates.includes(previous)) dateSelect.value = previous;
  dateHelp.textContent = dates.length ? 'Choose one date, not all three. Gavin will confirm your taster and remaining availability.' : 'These January intake dates have passed. Send an enquiry to discuss the next available start.';
}
function showSelection() {
  selectedItem = classes.find(item => item.id === classSelect.value) || null;
  updateDateChoices();
  const box = document.getElementById('selection-summary');
  box.hidden = !selectedItem;
  const state = selectedItem ? availabilityState(selectedItem) : null;
  const waiting = selectedItem && isWaitingList(selectedItem);
  if (selectedItem) {
    const next = selectedItem.upcoming ? 'New class coming March 2027. Exact start date and venue to be confirmed; this is a March waiting-list enquiry, not a January taster.' : waiting ? 'This is a waiting-list request, not a taster booking.' : 'Gavin will confirm availability and your preferred taster date.';
    box.textContent = `${selectedItem.label} — ${state.label}. ${next}`;
  }
  document.getElementById('enquiry-title').textContent = selectedItem?.upcoming ? 'Join the March waiting list' : waiting ? 'Request a waiting-list place' : 'Request a January taster';
  submitButton.textContent = selectedItem?.upcoming ? 'Join the March waiting list' : waiting ? 'Request a waiting-list place' : 'Request my free taster';
  updateAgeValidation();
}
function updateClassChoices(preselect = '') {
  const options = classes.filter(item => programmeMatches(item, programme.value));
  classSelect.replaceChildren(new Option(programme.value ? 'Choose your venue and time' : 'Choose a programme first', ''));
  classSelect.options[0].disabled = true;
  options.forEach(item => {
    const suffix = item.upcoming ? '' : isWaitingList(item) ? ' · Waiting list' : '';
    classSelect.add(new Option(`${item.label}${suffix}`, item.id));
  });
  classSelect.disabled = !programme.value;
  if (preselect && options.some(item => item.id === preselect)) classSelect.value = preselect;
  classHelp.textContent = programme.value ? `${options.length} matching classes. Full classes and the new March Pocklington class accept waiting-list enquiries.` : 'Choose a programme to see matching classes.';
  showSelection();
}
function updateAgeValidation() {
  const reference = referenceDateFor(selectedItem, dateSelect.disabled ? '' : dateSelect.value);
  const age = ageOnDate(dob.value, reference);
  const help = document.getElementById('age-help');
  const referenceLabel = formatIntakeDate(reference);
  dob.setCustomValidity('');
  help.textContent = age === null ? 'Used to match the student to an age-appropriate class.' : `Age on ${referenceLabel}: ${age}.${selectedItem?.upcoming ? ' March start date will be confirmed.' : ''}`;
  if (dob.value && age === null) dob.setCustomValidity('Please enter a valid date of birth before the intake date.');
  if (dob.value && age !== null && selectedItem && !eligibleForClass(selectedItem, programme.value, dob.value, reference)) {
    const min = programme.value === 'junior' ? 6 : selectedItem.minAge;
    const range = selectedItem.maxAge ? `${min}–${selectedItem.maxAge}` : `${min}+`;
    dob.setCustomValidity(`This class is for ages ${range}. Please choose another class or contact Gavin to discuss the right fit.`);
    help.textContent = `This class is for ages ${range}. A birthday near your start date? Contact Gavin and we'll help.`;
  }
}
function chooseClass(id) {
  if (sending) return;
  const item = classes.find(candidate => candidate.id === id);
  if (!item) return;
  programme.value = item.programme;
  dateSelect.value = '';
  updateClassChoices(id);
  document.getElementById('book').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  classSelect.focus({ preventScroll: true });
  track('select_class', { class_id: id, programme: item.programme });
}
function paintAvailability() {
  const timestamps = [];
  let fullClasses = 0;
  cards.forEach(card => {
    const item = classes.find(candidate => candidate.id === card.dataset.classId);
    const state = availabilityState(item);
    if (state.kind === 'full') fullClasses++;
    const status = card.querySelector('.status');
    status.textContent = state.label;
    status.dataset.state = state.kind;
    const button = card.querySelector('[data-choose]');
    button.textContent = state.cta;
    button.setAttribute('aria-label', `${state.cta}: ${item.label}`);
    if (!['unknown', 'upcoming'].includes(state.kind)) timestamps.push(Date.parse(item.checkedAt));
  });
  document.getElementById('full-class-note').textContent = fullClasses ? `${fullClasses} ${fullClasses === 1 ? 'class is' : 'classes are'} already full in our dated availability snapshot. ` : '';
  document.getElementById('availability-note').textContent = timestamps.length ?
    'Limited places in our January classes. Figures are a dated manual snapshot; Gavin confirms every place. Full classes accept waiting-list enquiries.' :
    'Ask about current availability. Gavin confirms the remaining places and your taster date for each class.';
  document.getElementById('snapshot-note').textContent = timestamps.length ? `Places confirmed as of ${new Date(Math.max(...timestamps)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' })}. Not a live booking feed.` : 'Availability is confirmed personally — no place is reserved until we confirm.';
  updateClassChoices(classSelect.value);
}

programmeFilter.addEventListener('change', updateFilters);
townFilter.addEventListener('change', updateFilters);
programme.addEventListener('change', () => { dateSelect.value = ''; updateClassChoices(); });
classSelect.addEventListener('change', () => { dateSelect.value = ''; showSelection(); });
dateSelect.addEventListener('change', updateAgeValidation);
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
  const waiting = isWaitingList(selectedItem);
  const preferredDate = waiting ? '' : dateSelect.value;
  if (preferredDate && !intakeDatesFor(selectedItem).includes(preferredDate)) {
    updateDateChoices();
    dateSelect.reportValidity();
    return;
  }
  const data = new FormData(form);
  const parentName = String(data.get('parent_name') || '').trim();
  const parts = parentName.split(/\s+/);
  const forename = parts.shift() || parentName;
  const surname = parts.join(' ') || 'Not provided';
  const [year, month, day] = dob.value.split('-');
  const dateOfBirth = `${day}/${month}/${year}`;
  const programmeName = programme.options[programme.selectedIndex].text;
  const reference = referenceDateFor(selectedItem, preferredDate);
  const age = ageOnDate(dob.value, reference);
  const params = new URLSearchParams(location.search);
  const utm = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].map(key => params.has(key) ? `${key}: ${params.get(key).slice(0, 180)}` : '').filter(Boolean).join('; ');
  const dateNote = selectedItem.upcoming ? 'March 2027 launch waiting list. Thursday 6–7pm. Exact start date and venue to be confirmed. No January taster requested.' : waiting ? 'Waiting list only; no taster date requested.' : preferredDate ? `Preferred taster date: ${formatIntakeDate(preferredDate)}.` : 'Please advise the next available taster date.';
  const payload = {
    Forenames: forename, Surname: surname, Email: String(data.get('email') || '').trim(),
    Mobile: String(data.get('phone') || '').trim(), MemberName: String(data.get('student_name') || '').trim(),
    DateOfBirth: dateOfBirth, ParentSurname: surname,
    Message: `${selectedItem.upcoming ? 'March 2027 Pocklington new class' : 'January 2027 new student intake'}. ${waiting ? 'WAITING-LIST REQUEST' : 'FREE TASTER ENQUIRY'}. Programme: ${programmeName}. Preferred class: ${selectedItem.label}. ${dateNote} Student DOB: ${dateOfBirth}. Age on ${reference}: ${age}. Displayed availability: ${state.label}. Snapshot checked: ${selectedItem.checkedAt || 'not applicable'}. No reservation promised. Contact consent given. Source: January intake landing page. ${utm}`
  };
  const submittedItem = { ...selectedItem };
  const enabledControls = [...form.querySelectorAll('input, select, button')].filter(control => !control.disabled);
  sending = true;
  enabledControls.forEach(control => { control.disabled = true; });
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
    document.getElementById('success-title').textContent = submittedItem.upcoming ? 'You have enquired about the March waiting list.' : waiting ? 'Your waiting-list enquiry has been sent.' : 'Your taster enquiry has been sent.';
    document.getElementById('success-copy').textContent = submittedItem.upcoming ? 'Gavin will be in touch about the new Pocklington Thursday 6–7pm class coming in March 2027. The exact start date and venue will be confirmed. This does not reserve a place.' : waiting ? 'Gavin will be in touch about the waiting list and any suitable alternatives. This does not reserve a place or guarantee when a space will become available.' : 'Gavin will be in touch to confirm the remaining places and your taster date. Your place is not reserved until confirmed.';
    success.hidden = false;
    success.focus();
    track('generate_lead', { class_id: submittedItem.id, enquiry_type: waiting ? 'waiting_list' : 'free_taster' });
  } catch (error) {
    formMessage.textContent = error.name === 'AbortError' ? 'We could not confirm receipt before the connection timed out. Please call 07833 665905 or WhatsApp us to check before sending again. Your details are still here.' : 'Your enquiry could not be confirmed. Your details are still here — please try again or call 07833 665905.';
    formMessage.hidden = false;
    enabledControls.forEach(control => { control.disabled = false; });
    submitButton.textContent = submittedItem.upcoming ? 'Join the March waiting list' : waiting ? 'Request a waiting-list place' : 'Request my free taster';
    sending = false;
  } finally { clearTimeout(timer); }
});

updateFilters();
paintAvailability();
submitButton.disabled = false;
document.getElementById('form-loading').hidden = true;
fetch('./january-classes.json', { cache: 'no-store' }).then(response => {
  if (!response.ok) throw new Error('Availability unavailable');
  return response.json();
}).then(config => {
  if (!Array.isArray(config.classes)) return;
  config.classes.forEach(snapshot => {
    const item = classes.find(candidate => candidate.id === snapshot.id);
    if (item && !item.upcoming) Object.assign(item, { remaining: snapshot.remaining, checkedAt: snapshot.checkedAt, expiresAt: snapshot.expiresAt, capacity: snapshot.capacity });
  });
  paintAvailability();
}).catch(() => paintAvailability());
