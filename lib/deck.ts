import { fromCode, ownLook, type Look } from './look.ts';

// The ghosts fanned out on the first screen: the seven painted fighters, and four made from the same parts.
// A fighter and the one made from its body stand five places apart, so the same face never stands twice side by side.
export const DECK: Look[] = [ownLook(0), ownLook(1), ownLook(2), ownLook(3), ownLook(5), ownLook(4), fromCode('1-0-3-6-1-2')!, fromCode('2-3-1-1-2-0')!, fromCode('3-1-5-5-0-1')!, fromCode('5-2-2-3-0-3')!, ownLook(6)];
