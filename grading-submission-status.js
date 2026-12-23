/* The 27 November 2026 grading has passed. No next grading date is confirmed.
 * Keep checklist practice and existing progress storage unchanged. */
(function () {
  'use strict';
  window.TRAIN_GRADING_DATE = null;
  window.TRAIN_GRADING_SUBMISSIONS_OPEN = false;

  function pauseSubmissions() {
    var button = document.getElementById('ttk-ready-btn');
    if (button) {
      button.setAttribute('aria-disabled', 'true');
      button.setAttribute('title', 'Next grading date to be confirmed — contact Gavin');
      button.textContent = 'Next grading date to be confirmed';
      if (button.tagName === 'BUTTON') button.disabled = true;
    }
    var label = document.getElementById('ttk-ready-label');
    if (label) label.textContent = 'Keep practising and saving your progress. Contact Gavin about the next grading.';
    var nameField = document.getElementById('ttk-name-field');
    if (nameField) nameField.style.display = 'none';
  }

  document.addEventListener('click', function (event) {
    var target = event.target.closest && event.target.closest('#ttk-ready-btn');
    if (target && !window.TRAIN_GRADING_SUBMISSIONS_OPEN) {
      event.preventDefault();
      event.stopImmediatePropagation();
      pauseSubmissions();
    }
  }, true);
  document.addEventListener('submit', function (event) {
    if (event.target.id === 'ttk-formspree' && !window.TRAIN_GRADING_SUBMISSIONS_OPEN) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
  document.addEventListener('change', pauseSubmissions);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pauseSubmissions);
  else pauseSubmissions();
}());
