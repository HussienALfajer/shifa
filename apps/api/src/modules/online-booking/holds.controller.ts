// Holding a time while booking online (spec A-11a; slice A-11a-04): public, since nobody is signed in
// yet. A hold is its device's, by an HttpOnly cookie, and another device's answers 404.
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post } from '@nestjs/common';
import {
  type Hold,
  publicHoldCreate,
  publicHoldExtend,
  publicHoldRead,
  publicHoldRelease,
  type RequestBody,
  type RequestParams,
} from '@shifa/contracts';
import { Public } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { PROOF_COOKIE } from '../identity/index.ts';
import { PATIENT_COOKIE } from '../patient-account/index.ts';
import { type Device, Holds } from './holds.service.ts';

const deviceOf = (request: RequestMeta): Device => ({
  ip: request.ip,
  proofCookie: request.cookie(PROOF_COOKIE),
  sessionCookie: request.cookie(PATIENT_COOKIE),
});

@Controller('public/holds')
export class HoldsController {
  constructor(@Inject(Holds) private readonly holds: Holds) {}

  @Public()
  @Contract(publicHoldCreate)
  @Post()
  async create(
    @Body() body: RequestBody<typeof publicHoldCreate>,
    @ClientRequest() request: RequestMeta,
  ): Promise<Hold> {
    const { hold, cookie } = await this.holds.create(body, deviceOf(request));
    request.setCookie(cookie);
    return hold;
  }

  @Public()
  @Contract(publicHoldRead)
  @Get(':id')
  read(
    @Param() params: RequestParams<typeof publicHoldRead>,
    @ClientRequest() request: RequestMeta,
  ): Promise<Hold> {
    return this.holds.read(params.id, deviceOf(request));
  }

  @Public()
  @Contract(publicHoldExtend)
  @HttpCode(200)
  @Post(':id/extend')
  extend(
    @Param() params: RequestParams<typeof publicHoldExtend>,
    @ClientRequest() request: RequestMeta,
  ): Promise<Hold> {
    return this.holds.extend(params.id, deviceOf(request));
  }

  @Public()
  @Contract(publicHoldRelease)
  @HttpCode(204)
  @Delete(':id')
  release(
    @Param() params: RequestParams<typeof publicHoldRelease>,
    @ClientRequest() request: RequestMeta,
  ): Promise<void> {
    return this.holds.release(params.id, deviceOf(request));
  }
}
