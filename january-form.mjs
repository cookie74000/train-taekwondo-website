export function validateContactFields(values) {
  const cleaned = {};
  const errors = {};
  const labels = { parent_name: 'your name', student_name: "the student's name", phone: 'a phone number' };
  for (const [key, label] of Object.entries(labels)) {
    cleaned[key] = String(values[key] || '').trim();
    if (!cleaned[key]) errors[key] = `Please enter ${label}, not just spaces.`;
  }
  return { cleaned, errors };
}
