export const EXERCISE_GROUPS: { group: string; items: string[] }[] = [
  {
    group: 'Brust',
    items: ['Bankdrücken', 'Schrägbankdrücken', 'Kurzhantel-Bankdrücken', 'Butterfly', 'Kabelzug-Crossover', 'Dips', 'Liegestütze']
  },
  {
    group: 'Rücken',
    items: ['Klimmzüge', 'Latzug', 'Langhantelrudern', 'Kurzhantelrudern', 'Kabelrudern', 'Kreuzheben', 'Hyperextensions']
  },
  {
    group: 'Beine',
    items: ['Kniebeugen', 'Beinpresse', 'Ausfallschritte', 'Bulgarian Split Squats', 'Rumänisches Kreuzheben', 'Beinstrecker', 'Beinbeuger', 'Wadenheben', 'Hip Thrust']
  },
  {
    group: 'Schultern',
    items: ['Schulterdrücken', 'Military Press', 'Seitheben', 'Frontheben', 'Face Pulls', 'Reverse Butterfly']
  },
  {
    group: 'Arme',
    items: ['Bizepscurls', 'Hammercurls', 'SZ-Curls', 'Trizepsdrücken am Kabel', 'French Press', 'Enges Bankdrücken']
  },
  {
    group: 'Rumpf',
    items: ['Plank', 'Crunches', 'Beinheben hängend', 'Russian Twists', 'Ab Wheel', 'Cable Crunch']
  }
];

export const ALL_EXERCISES = EXERCISE_GROUPS.flatMap((g) => g.items);
