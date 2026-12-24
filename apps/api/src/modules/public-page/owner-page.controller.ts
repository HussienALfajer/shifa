// «الصفحة العامة» (spec A-11a; slice A-11a-02): the clinic's owner alone. Publishing needs the clinic's
// `public.booking`; stopping never does.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put } from '@nestjs/common';
import {
  type AddressAnswer,
  type PublicPage,
  type PublicPageFigures,
  type PublicPoster,
  publicPageAddressCheck,
  publicPageFee,
  publicPageFigures,
  publicPageHidden,
  publicPagePoster,
  publicPagePublish,
  publicPageRead,
  publicPageStop,
  type RequestBody,
  type RequestParams,
} from '@shifa/contracts';
import {
  CurrentScope,
  type RequestScope,
  RequireEntitlement,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { PUBLIC_BOOKING } from './copies.service.ts';
import { OwnerPageService } from './owner-page.service.ts';

@Controller('public-page')
export class OwnerPageController {
  constructor(@Inject(OwnerPageService) private readonly page: OwnerPageService) {}

  @RequirePermission('public.page.manage')
  @Contract(publicPageRead)
  @Get()
  read(@CurrentScope() scope: RequestScope): Promise<PublicPage> {
    return this.page.read(scope);
  }

  @RequirePermission('public.page.manage')
  @Contract(publicPageAddressCheck)
  @HttpCode(200)
  @Post('address/check')
  checkAddress(
    @Body() body: RequestBody<typeof publicPageAddressCheck>,
    @CurrentScope() scope: RequestScope,
  ): Promise<AddressAnswer> {
    return this.page.checkAddress(scope, body.address);
  }

  @RequirePermission('public.page.manage')
  @RequireEntitlement(PUBLIC_BOOKING)
  @Contract(publicPagePublish)
  @HttpCode(200)
  @Post('publish')
  publish(
    @Body() body: RequestBody<typeof publicPagePublish>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<PublicPage> {
    return this.page.publish(scope, body, request.requestId);
  }

  @RequirePermission('public.page.manage')
  @Contract(publicPageStop)
  @HttpCode(200)
  @Post('stop')
  stop(
    @Body() body: RequestBody<typeof publicPageStop>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<PublicPage> {
    return this.page.stop(scope, body, request.requestId);
  }

  @RequirePermission('public.page.manage')
  @Contract(publicPageFee)
  @Put('doctors/:memberId/fee')
  fee(
    @Param() params: RequestParams<typeof publicPageFee>,
    @Body() body: RequestBody<typeof publicPageFee>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<PublicPage> {
    return this.page.fee(scope, params.memberId, body, request.requestId);
  }

  @RequirePermission('public.page.manage')
  @Contract(publicPageHidden)
  @Put('doctors/:memberId/hidden')
  hidden(
    @Param() params: RequestParams<typeof publicPageHidden>,
    @Body() body: RequestBody<typeof publicPageHidden>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<PublicPage> {
    return this.page.hidden(scope, params.memberId, body, request.requestId);
  }

  @RequirePermission('public.page.manage')
  @Contract(publicPageFigures)
  @Get('figures')
  figures(@CurrentScope() scope: RequestScope): Promise<PublicPageFigures> {
    return this.page.figures(scope);
  }

  @RequirePermission('public.page.manage')
  @Contract(publicPagePoster)
  @Get('poster')
  poster(@CurrentScope() scope: RequestScope): Promise<PublicPoster> {
    return this.page.poster(scope);
  }
}
