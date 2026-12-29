// Sample data for the extra modules: timetable, notes, quizzes, notices, results and the school bus.
// The live app reads these from the school's server; this file only feeds the preview.

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SUBJ = ['Maths', 'English', 'Science', 'Kannada', 'Social', 'Computers', 'PE', 'Art'];
const TIMES = ['8:45', '9:30', '10:15', '11:15', '12:00', '1:30', '2:15'];

export function timetable(level, section, date = new Date()) {
  const day = date.getDay();
  if (day === 0) return {day: DAYS[day], periods: []};
  const seed = (level + section).split('').reduce((a, c) => a + c.charCodeAt(0), 0) + day * 3;
  const periods = TIMES.map((t, i) => ({time: t, subject: SUBJ[(seed + i * 5) % SUBJ.length], teacher: ['Ms Rao', 'Mr Iyer', 'Ms Khan', 'Mr Gowda', 'Ms Das'][(seed + i) % 5], room: 'Room ' + (10 + ((seed + i) % 12))}));
  return {day: DAYS[day], periods};
}

export const NOTES = [
  {id: 'N1', subject: 'Science', title: 'Plants make their own food', kind: 'Notes', mins: 6, body: 'Leaves take in sunlight, water and air. Inside the leaf, chlorophyll uses sunlight to turn water and carbon dioxide into food (sugar) and oxygen. This is called photosynthesis.'},
  {id: 'N2', subject: 'Maths', title: 'Adding fractions with the same bottom number', kind: 'Notes', mins: 4, body: 'When the denominators match, add the numerators and keep the denominator. 2/7 + 3/7 = 5/7. Simplify at the end if you can.'},
  {id: 'N3', subject: 'English', title: 'Describing words (adjectives)', kind: 'Notes', mins: 5, body: 'Adjectives tell us more about a noun: a tall tree, three red apples, a noisy class. Try to use two new adjectives in your homework paragraph.'},
  {id: 'N4', subject: 'Social', title: 'Rivers of Karnataka', kind: 'Notes', mins: 7, body: 'The Kaveri, Krishna, Tungabhadra and Sharavathi are the main rivers. The Kaveri starts at Talakaveri in Kodagu and flows east into Tamil Nadu.'},
];

export const QUIZZES = [
  {id: 'Q1', subject: 'Science', title: 'Plants and food', questions: [
    {q: 'What do plants need to make food?', options: ['Sunlight, water and air', 'Only soil', 'Only water'], a: 0},
    {q: 'What gas do leaves give out?', options: ['Carbon dioxide', 'Oxygen', 'Nitrogen'], a: 1},
    {q: 'What gives leaves their green colour?', options: ['Chlorophyll', 'Water', 'Roots'], a: 0},
  ]},
  {id: 'Q2', subject: 'Maths', title: 'Fractions', questions: [
    {q: '2/7 + 3/7 = ?', options: ['5/14', '5/7', '6/7'], a: 1},
    {q: 'Which is bigger?', options: ['1/2', '1/3', 'They are equal'], a: 0},
    {q: '4/8 is the same as…', options: ['1/4', '1/2', '2/3'], a: 1},
  ]},
];

export const NOTICES = [
  {id: 'X1', date: 'Today', title: 'Annual Day rehearsals', body: 'Rehearsals run after school from Monday to Thursday next week. Students in the dance and drama groups stay until 4:30 PM.', tag: 'Event'},
  {id: 'X2', date: 'Yesterday', title: 'Parent–teacher meeting on Saturday', body: 'Meet your child’s class teacher between 9 AM and 12 noon. Report cards for the second term will be shared.', tag: 'Meeting'},
  {id: 'X3', date: '26 Dec', title: 'Winter uniform', body: 'Sweaters in the school colour may be worn until the end of January.', tag: 'Info'},
];

export function results(name) {
  const base = name.length % 7;
  return [
    {exam: 'Mid-term', subjects: [['Maths', 78 + base], ['English', 84 - base], ['Science', 81 + base], ['Kannada', 75], ['Social', 80 + (base % 3)]]},
    {exam: 'First unit test', subjects: [['Maths', 72 + base], ['English', 80], ['Science', 76 + base], ['Kannada', 70], ['Social', 74]]},
  ];
}

// The morning bus route. x and y are points on the map drawing; mins is minutes from the depot.
export const ROUTE = {
  bus: 'KA 09 F 4521', route: 'Route 4 · Vijayanagar', driver: 'Ravi Kumar', helper: 'Lakshmi',
  stops: [
    {name: 'School depot', x: 34, y: 262, mins: 0},
    {name: 'Hebbal Circle', x: 92, y: 214, mins: 6},
    {name: 'Metro Station', x: 170, y: 226, mins: 12},
    {name: 'Saraswathi Park', x: 214, y: 160, mins: 19},
    {name: 'Your stop', x: 280, y: 118, mins: 27, home: true},
    {name: 'Sample Vidya School', x: 326, y: 48, mins: 36, school: true},
  ],
  path: [[34, 262], [60, 240], [92, 214], [130, 232], [170, 226], [196, 196], [214, 160], [248, 140], [280, 118], [300, 86], [326, 48]],
};
