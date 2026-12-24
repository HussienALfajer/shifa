// «الشاشات» and the waiting-room TV (slice A-05-06; contract rows «الشاشات», «شاشة الانتظار»):
// the owner's routes (`queue.setup.manage`; the test `queue.manage`) and the TV's public routes.
// The TV's credentials travel in the body (poll token) or `Authorization: Screen` (device token),
// never in a path or query string, and are never logged.
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  type PlayList,
  type QueueScreenList,
  type QueueScreenResult,
  queueScreenCreate,
  queueScreenPair,
  queueScreenRevoke,
  queueScreens,
  queueScreenTest,
  queueScreenUpdate,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
  type ScreenPairingCode,
  type ScreenPairingState,
  type ScreenRealtimeToken,
  type ScreenState,
  screenPairingCreate,
  screenPairingPoll,
  screenRealtimeToken,
  screenState,
  screenVoiceClips,
  screenVoiceResults,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  PermissionCheck,
  type Principal,
  Public,
  type RequestScope,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { ScreenDevices } from '../identity/index.ts';
import { ScreenDeviceService } from './screen-device.service.ts';
import { ScreensService } from './screens.service.ts';

@Controller('queue/screens')
export class QueueScreensController {
  constructor(
    @Inject(ScreensService) private readonly screens: ScreensService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #who(scope: RequestScope, principal: Principal) {
    return { scope, principal, permissions: this.permissions };
  }

  @RequirePermission('queue.setup.manage')
  @Contract(queueScreens)
  @Get()
  list(
    @Query() query: RequestQuery<typeof queueScreens>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<QueueScreenList> {
    return this.screens.list(this.#who(scope, principal), query.branchId);
  }

  @RequirePermission('queue.setup.manage')
  @Contract(queueScreenCreate)
  @Post()
  create(
    @Body() body: RequestBody<typeof queueScreenCreate>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<QueueScreenResult> {
    return this.screens.create(this.#who(scope, principal), body, request.requestId);
  }

  @RequirePermission('queue.setup.manage')
  @Contract(queueScreenUpdate)
  @Patch(':id')
  update(
    @Param() params: RequestParams<typeof queueScreenUpdate>,
    @Body() body: RequestBody<typeof queueScreenUpdate>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<QueueScreenResult> {
    return this.screens.update(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('queue.setup.manage')
  @Contract(queueScreenPair)
  @HttpCode(200)
  @Post(':id/pair')
  pair(
    @Param() params: RequestParams<typeof queueScreenPair>,
    @Body() body: RequestBody<typeof queueScreenPair>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<QueueScreenResult> {
    return this.screens.pair(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('queue.setup.manage')
  @Contract(queueScreenRevoke)
  @HttpCode(204)
  @Post(':id/revoke')
  async revoke(
    @Param() params: RequestParams<typeof queueScreenRevoke>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<void> {
    await this.screens.revoke(this.#who(scope, principal), params.id, request.requestId);
  }

  @RequirePermission('queue.manage')
  @Contract(queueScreenTest)
  @HttpCode(202)
  @Post(':id/test')
  async test(
    @Param() params: RequestParams<typeof queueScreenTest>,
    @Body() body: RequestBody<typeof queueScreenTest>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<void> {
    await this.screens.test(this.#who(scope, principal), params.id, body);
  }
}

@Controller()
export class ScreenDeviceController {
  constructor(
    @Inject(ScreenDevices) private readonly devices: ScreenDevices,
    @Inject(ScreenDeviceService) private readonly screen: ScreenDeviceService,
  ) {}

  @Public()
  @Contract(screenPairingCreate)
  @Post('screen-devices/pairing-codes')
  code(@ClientRequest() request: RequestMeta): Promise<ScreenPairingCode> {
    return this.devices.createCode(request.ip, request.userAgent);
  }

  @Public()
  @Contract(screenPairingPoll)
  @HttpCode(200)
  @Post('screen-devices/pairing-codes/poll')
  async poll(@Body() body: RequestBody<typeof screenPairingPoll>): Promise<ScreenPairingState> {
    const state = await this.devices.poll(body.pollToken);
    if (!state) throw new NotFoundException();
    return state;
  }

  @Public()
  @Contract(screenState)
  @Get('screen/state')
  state(
    @Query() query: RequestQuery<typeof screenState>,
    @ClientRequest() request: RequestMeta,
  ): Promise<ScreenState> {
    return this.screen.state(request.screenToken, query.live === true);
  }

  @Public()
  @Contract(screenRealtimeToken)
  @Get('screen/realtime-token')
  realtimeToken(@ClientRequest() request: RequestMeta): Promise<ScreenRealtimeToken> {
    return this.screen.realtimeToken(request.screenToken);
  }

  @Public()
  @Contract(screenVoiceClips)
  @Get('screen/voice/clips')
  async voiceClips(@ClientRequest() request: RequestMeta): Promise<PlayList> {
    const { list, etag } = await this.screen.voiceClips(request.screenToken);
    request.setEtag(etag);
    return list;
  }

  /** What the TV did with the calls, and its sound (A-10-03). */
  @Public()
  @Contract(screenVoiceResults)
  @HttpCode(202)
  @Post('screen/voice/results')
  async voiceResults(
    @Body() body: RequestBody<typeof screenVoiceResults>,
    @ClientRequest() request: RequestMeta,
  ): Promise<void> {
    await this.screen.report(request.screenToken, body);
  }
}
