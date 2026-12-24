// The gateway containers' webhook (spec A-09 criterion 19; ADR-0036; slice A-09-02). Public to the
// access guard because no person calls it: WebhookGate checks who does. The body arrives as bytes
// and is parsed only after its signature.
import {
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  Post,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { type RequestParams, whatsappWebhook } from '@shifa/contracts';
import { Public } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { Webhooks } from './webhook.service.ts';

@Controller('webhooks/whatsapp')
export class WhatsAppWebhookController {
  constructor(@Inject(Webhooks) private readonly webhooks: Webhooks) {}

  @Public()
  @Contract(whatsappWebhook)
  @HttpCode(204)
  @Post(':container')
  async receive(
    @Param() params: RequestParams<typeof whatsappWebhook>,
    @Body() body: Buffer,
    @ClientRequest() request: RequestMeta,
  ): Promise<void> {
    switch (await this.webhooks.receive(params.container, body, request)) {
      case 'done':
        return;
      case 'unknown':
        throw new NotFoundException();
      case 'unsigned':
        throw new UnauthorizedException();
      case 'foreign':
        throw new ForbiddenException();
      case 'again':
        throw new ServiceUnavailableException();
    }
  }
}
