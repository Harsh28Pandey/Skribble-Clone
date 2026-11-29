import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '../config';

export function generateRoomCode(isTaken: (code: string) => boolean): string {
  for (let attempt = 0; attempt < 1000; attempt++) {
    let code = '';
    for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
      const index = Math.floor(Math.random() * ROOM_CODE_ALPHABET.length);
      code += ROOM_CODE_ALPHABET[index];
    }
    if (!isTaken(code)) {
      return code;
    }
  }
  throw new Error('Unable to generate unique room code');
}
