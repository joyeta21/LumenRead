export interface ReadingPassage {
  id: string;
  title: string;
  text: string;
  wordCount: number;
}

export const SCREENING_PASSAGE: ReadingPassage = {
  id: 'screening-1',
  title: 'The Quiet Pond',
  text: 'By the quiet pond, a proud dark bird dropped a pale pebble beside a big dog. Deep ripples spread across the dappled water as the dog barked back. Quick drops splashed onto dry paper on a nearby wooden bench. Despite the brief uproar, both stayed calm, watching bright bubbles drift past broad green reeds until dusk painted the park.',
  wordCount: 59,
};

export const ADAPTIVE_PASSAGE: ReadingPassage = {
  id: 'adaptive-2',
  title: 'The Porch Notebook',
  text: 'Before midday, a curious pupil opened a dusty purple book on a quiet porch. Bold diagrams depicted deep planetary orbits and bright dipole clouds spinning above blue peaks. Page by page, rapid doubts faded as clear patterns pulled every detail into place. By dusk, the proud reader packed the pad, prepared to debate bold ideas back in class.',
  wordCount: 58,
};
