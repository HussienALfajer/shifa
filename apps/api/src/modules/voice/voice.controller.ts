// The voice pack's routes (spec A-10; slice A-10-02; the screen contract's rows «حزم الصوت» and "One
// clip"). What a screen may play is served by the queue module, which knows the screens.
import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Inject,
  Param,
  Post,
  Put,
  Query,
  StreamableFile,
} from '@nestjs/common';
import {
  type MarkedVoiceClip,
  platformVoicePackChunk,
  platformVoicePackClipAudio,
  platformVoicePackClipMark,
  platformVoicePackClips,
  platformVoicePackCommit,
  platformVoicePackPublish,
  platformVoicePackRestore,
  platformVoicePacks,
  platformVoicePackUpload,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
  type Upload,
  type UploadOffset,
  VOICE_CLIP_TYPE,
  type VoiceClipList,
  type VoicePackHead,
  type VoicePackList,
  voiceClipAudio,
} from '@shifa/contracts';
import { CurrentPrincipal, PlatformAdmin, type Principal, Public } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { ClipSounds } from './clip-sound.service.ts';
import { VoicePacks } from './packs.service.ts';
import { VoicePackUploads } from './uploads.service.ts';

const sound = (bytes: Buffer) =>
  new StreamableFile(bytes, { type: VOICE_CLIP_TYPE, length: bytes.length });

@Controller('platform/voice-packs')
export class VoicePacksController {
  constructor(
    @Inject(VoicePacks) private readonly packs: VoicePacks,
    @Inject(VoicePackUploads) private readonly uploads: VoicePackUploads,
  ) {}

  @PlatformAdmin()
  @Contract(platformVoicePacks)
  @Get()
  list(
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VoicePackList> {
    return this.packs.list(principal, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformVoicePackUpload)
  @HttpCode(200)
  @Post('uploads')
  start(
    @Body() body: RequestBody<typeof platformVoicePackUpload>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Upload> {
    return this.uploads.start(principal, body, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformVoicePackChunk)
  @Put('uploads/:uploadId/chunks/:offset')
  chunk(
    @Param() params: RequestParams<typeof platformVoicePackChunk>,
    @Body() bytes: Buffer,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<UploadOffset> {
    const { uploadId, offset } = params;
    return this.uploads.chunk(principal, uploadId, offset, bytes, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformVoicePackCommit)
  @HttpCode(202)
  @Post('uploads/:uploadId/commit')
  commit(
    @Param() params: RequestParams<typeof platformVoicePackCommit>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VoicePackHead> {
    return this.uploads.commit(principal, params.uploadId, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformVoicePackClips)
  @Get(':id/clips')
  clips(
    @Param() params: RequestParams<typeof platformVoicePackClips>,
    @Query() query: RequestQuery<typeof platformVoicePackClips>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VoiceClipList> {
    return this.packs.clips(principal, params.id, query, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformVoicePackClipAudio)
  @Header('x-content-type-options', 'nosniff')
  @Get(':id/clips/:key/audio')
  async audio(
    @Param() params: RequestParams<typeof platformVoicePackClipAudio>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<StreamableFile> {
    return sound(await this.packs.audio(principal, params.id, params.key, request.requestId));
  }

  @PlatformAdmin()
  @Contract(platformVoicePackClipMark)
  @Put(':id/clips/:key/mark')
  mark(
    @Param() params: RequestParams<typeof platformVoicePackClipMark>,
    @Body() body: RequestBody<typeof platformVoicePackClipMark>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<MarkedVoiceClip> {
    return this.packs.mark(principal, params, body, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformVoicePackPublish)
  @HttpCode(200)
  @Post(':id/publish')
  publish(
    @Param() params: RequestParams<typeof platformVoicePackPublish>,
    @Body() body: RequestBody<typeof platformVoicePackPublish>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VoicePackHead> {
    return this.packs.publish(principal, params.id, body.expectedUpdatedAt, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformVoicePackRestore)
  @HttpCode(200)
  @Post(':id/restore')
  restore(
    @Param() params: RequestParams<typeof platformVoicePackRestore>,
    @Body() body: RequestBody<typeof platformVoicePackRestore>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VoicePackHead> {
    return this.packs.restore(principal, params.id, body.expectedUpdatedAt, request.requestId);
  }
}

@Controller('voice/clips')
export class VoiceClipsController {
  constructor(@Inject(ClipSounds) private readonly sounds: ClipSounds) {}

  @Public()
  @Contract(voiceClipAudio)
  @Header('x-content-type-options', 'nosniff')
  @Get(':sha256')
  async clip(
    @Param() params: RequestParams<typeof voiceClipAudio>,
    @ClientRequest() request: RequestMeta,
  ): Promise<StreamableFile> {
    return sound(await this.sounds.read(params.sha256, request.ip));
  }
}
