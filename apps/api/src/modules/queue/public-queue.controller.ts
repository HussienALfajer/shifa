// The public QR page's read (spec A-05 criterion 16; slice A-05-07; contract row "Public QR
// page"): no session; the ticket's token is the path, never logged (request lines carry the route
// template). Every answer is `no-store`, `noindex` and `no-referrer` (app.ts).
import { Controller, Get, Inject, Param } from '@nestjs/common';
import { type PublicQueueStatus, publicQueueStatus, type RequestParams } from '@shifa/contracts';
import { Public } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { PublicQueueService } from './public-queue.service.ts';

@Controller('public/queue')
export class PublicQueueController {
  constructor(@Inject(PublicQueueService) private readonly queue: PublicQueueService) {}

  @Public()
  @Contract(publicQueueStatus)
  @Get(':token')
  read(
    @Param() params: RequestParams<typeof publicQueueStatus>,
    @ClientRequest() request: RequestMeta,
  ): Promise<PublicQueueStatus> {
    return this.queue.read(params.token, request.ip);
  }
}
