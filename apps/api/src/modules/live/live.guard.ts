import { type CanActivate, Inject, Injectable } from '@nestjs/common';
import { LIVE, type LiveConfig } from '../../config/live';
import { DomainError } from '../../domain/errors';

/**
 * First guard of every live controller, before sign-in is looked at: while LIVE_ENABLED is off (or the site is in
 * preview) every request is refused with 404, as if the route did not exist.
 */
@Injectable()
export class LiveSwitchGuard implements CanActivate {
  constructor(@Inject(LIVE) private readonly live: LiveConfig) {}
  canActivate() {
    if (!this.live.enabled) throw new DomainError('NOT_FOUND', 'Not found');
    return true;
  }
}
