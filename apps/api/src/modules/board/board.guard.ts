import { type CanActivate, Inject, Injectable } from '@nestjs/common';
import { BOARD, type BoardConfig } from '../../config/board';
import { DomainError } from '../../domain/errors';

/**
 * First guard of every board controller, before sign-in is looked at: while BOARD_ENABLED is off (or the site is in
 * preview) every board request is refused with 404, as if the route did not exist.
 */
@Injectable()
export class BoardSwitchGuard implements CanActivate {
  constructor(@Inject(BOARD) private readonly board: BoardConfig) {}
  canActivate() {
    if (!this.board.enabled) throw new DomainError('NOT_FOUND', 'Not found');
    return true;
  }
}
