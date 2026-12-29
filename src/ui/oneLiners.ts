export type LineKind = 'crashed' | 'stopped' | 'busted' | 'record';

export const ONE_LINERS: Record<LineKind, readonly string[]> = {
  crashed: [
    'The ground was there the whole time.',
    'Bold choice, using your face as a brake.',
    'Wheels go on the bottom. Common mistake.',
    'Your driving instructor just felt a chill.',
    'Technically, you did arrive somewhere.',
    'The helmet left first. Smart helmet.',
    'Gravity remains undefeated.',
    'That hill has been there for ten thousand years.',
    'Somewhere, an insurance form is crying.',
    'Nine out of ten passengers prefer walking.',
    'You had one job. It had two pedals.',
    'A perfect landing, if you were a lawn dart.',
    'The car is fine. The car is always fine.',
    'Parking: upside down. Score: also upside down.',
    'We paused the applause until further notice.',
    'Next time, try the road side of the road.',
    'Your sat nav has asked to be left out of this.',
    'Even the scarecrow looked away.',
  ],
  stopped: [
    'The little orange bar was not a decoration.',
    'Fuel: famously useful in cars.',
    'Have you tried getting out and pushing?',
    'A beautiful place to reconsider your choices.',
    'You have reached your destination, apparently.',
    'The red cans are free. Just so you know.',
    'Out of fuel, out of ideas, out of excuses.',
    'Congratulations on your new garden ornament.',
    'Breakdown cover also declined to comment.',
    'And that, class, is why we read gauges.',
  ],
  busted: [
    'You have the right to remain slow.',
    'Caught by a man holding a coffee.',
    'Anything you drive may be used against you.',
    'The getaway car needs to get away.',
    'They were not even trying that hard.',
    'Pulled over by gravity and two officers.',
    'Your one phone call went to a tow truck.',
    'Fastest thing here was the paperwork.',
    'License and registration. And an explanation.',
    'The siren was a hint.',
  ],
  record: [
    'A new best. The bar was on the floor.',
    'Your furthest mistake yet!',
    'Record broken. So is the driver.',
    'Personal best. Emphasis on personal.',
    'Look at you, failing further away than ever.',
    'History was made. Historians were not notified.',
  ],
};

/** Picks a line, never the same one twice in a row. */
export class LinePicker {
  private last = '';
  constructor(private readonly random: () => number = Math.random) {}

  pick(kind: LineKind): string {
    const options = ONE_LINERS[kind].filter((l) => l !== this.last);
    this.last = options[Math.min(options.length - 1, Math.floor(this.random() * options.length))]!;
    return this.last;
  }
}
