// The branch's voice (slice A-10-03; the A-10 screen contract's rows): its settings
// (`queue.setup.manage`), the mute and the reception window's reports (`queue.manage`), the clips
// (`queue.view`, A-10-02), all behind the entitlement `queue.voice`; and «سجل النداءات»
// (`queue.view`), which a clinic without the entitlement reads too (its calls are still its calls).
import { Body, Controller, Get, HttpCode, Inject, Post, Put, Query } from '@nestjs/common';
import {
  type CallLog,
  type PlayList,
  type QueueVoice,
  queueCallLog,
  queueVoice,
  queueVoiceClips,
  queueVoiceMute,
  queueVoiceResults,
  queueVoiceSave,
  type RequestBody,
  type RequestQuery,
  type VoiceMute,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  PermissionCheck,
  type Principal,
  type RequestScope,
  RequireEntitlement,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import type { Who } from './access.ts';
import { CallLogService } from './call-log.service.ts';
import { QueueReadsService } from './reads.service.ts';
import { VoiceSettingsService } from './voice-settings.service.ts';

@Controller('queue')
export class QueueVoiceController {
  constructor(
    @Inject(VoiceSettingsService) private readonly voice: VoiceSettingsService,
    @Inject(CallLogService) private readonly log: CallLogService,
    @Inject(QueueReadsService) private readonly reads: QueueReadsService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #who(scope: RequestScope, principal: Principal): Who {
    return { scope, permissions: this.permissions, principal };
  }

  @RequirePermission('queue.setup.manage')
  @RequireEntitlement('queue.voice')
  @Contract(queueVoice)
  @Get('voice')
  read(
    @Query() query: RequestQuery<typeof queueVoice>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<QueueVoice> {
    return this.voice.read(this.#who(scope, principal), query.branchId);
  }

  @RequirePermission('queue.setup.manage')
  @RequireEntitlement('queue.voice')
  @Contract(queueVoiceSave)
  @Put('voice')
  save(
    @Body() body: RequestBody<typeof queueVoiceSave>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<QueueVoice> {
    return this.voice.save(this.#who(scope, principal), body, request.requestId);
  }

  @RequirePermission('queue.manage')
  @RequireEntitlement('queue.voice')
  @Contract(queueVoiceMute)
  @Put('voice/mute')
  mute(
    @Body() body: RequestBody<typeof queueVoiceMute>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VoiceMute> {
    return this.voice.mute(this.#who(scope, principal), body, request.requestId);
  }

  @RequirePermission('queue.manage')
  @RequireEntitlement('queue.voice')
  @Contract(queueVoiceResults)
  @HttpCode(202)
  @Post('voice/results')
  async results(
    @Body() body: RequestBody<typeof queueVoiceResults>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<void> {
    await this.log.report(this.#who(scope, principal), body);
  }

  /** What «استمع» and the reception's window may play (A-10-02). */
  @RequirePermission('queue.view')
  @RequireEntitlement('queue.voice')
  @Contract(queueVoiceClips)
  @Get('voice/clips')
  async clips(
    @Query() query: RequestQuery<typeof queueVoiceClips>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PlayList> {
    const { list, etag } = await this.reads.voiceClips(this.#who(scope, principal), query.branchId);
    request.setEtag(etag);
    return list;
  }

  @RequirePermission('queue.view')
  @Contract(queueCallLog)
  @Get('calls')
  calls(
    @Query() query: RequestQuery<typeof queueCallLog>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<CallLog> {
    return this.log.list(this.#who(scope, principal), query);
  }
}
