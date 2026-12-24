// «توثيق الأطباء» of the super admin (spec A-11a criteria 3 to 5, 48 to 51, 63; slice A-11a-02). A
// paper's page is an image made here, never kept by the browser and unable to act in the page.
import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Inject,
  Param,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import {
  type PlaceReview,
  platformPlace,
  platformPlaceCheck,
  platformVerification,
  platformVerificationApprove,
  platformVerificationPaper,
  platformVerificationReopen,
  platformVerificationReturn,
  platformVerificationSearch,
  platformVerificationStop,
  platformVerifications,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
  type VerificationQueue,
  type VerificationReview,
} from '@shifa/contracts';
import { CurrentPrincipal, PlatformAdmin, type Principal } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { DecisionsService } from './decisions.service.ts';
import { PlacesService } from './places.service.ts';
import { PlatformQueue } from './platform-queue.service.ts';
import { ReviewService } from './review.service.ts';

@Controller('platform')
export class PlatformVerificationController {
  constructor(
    @Inject(PlatformQueue) private readonly queue: PlatformQueue,
    @Inject(ReviewService) private readonly reviews: ReviewService,
    @Inject(DecisionsService) private readonly decisions: DecisionsService,
    @Inject(PlacesService) private readonly places: PlacesService,
  ) {}

  @PlatformAdmin()
  @Contract(platformVerifications)
  @Get('verifications')
  list(
    @Query() query: RequestQuery<typeof platformVerifications>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VerificationQueue> {
    return this.queue.list(principal, query, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformVerificationSearch)
  @HttpCode(200)
  @Post('verifications/search')
  search(
    @Body() body: RequestBody<typeof platformVerificationSearch>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VerificationQueue> {
    return this.queue.search(principal, body.name, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformVerification)
  @Get('verifications/:id')
  read(
    @Param() params: RequestParams<typeof platformVerification>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VerificationReview> {
    return this.reviews.read(principal, params.id, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformVerificationPaper)
  @Header('content-disposition', 'inline')
  @Header('content-security-policy', "default-src 'none'; frame-ancestors 'none'")
  @Header('cross-origin-resource-policy', 'same-origin')
  @Header('referrer-policy', 'no-referrer')
  @Header('x-content-type-options', 'nosniff')
  @Get('verifications/:id/papers/:paperId')
  async paper(
    @Param() params: RequestParams<typeof platformVerificationPaper>,
    @Query() query: RequestQuery<typeof platformVerificationPaper>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<StreamableFile> {
    const image = await this.reviews.paper(principal, params, query.page ?? 1, request.requestId);
    return new StreamableFile(image, { type: 'image/jpeg', length: image.length });
  }

  @PlatformAdmin()
  @Contract(platformVerificationReturn)
  @HttpCode(200)
  @Post('verifications/:id/return')
  return(
    @Param() params: RequestParams<typeof platformVerificationReturn>,
    @Body() body: RequestBody<typeof platformVerificationReturn>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VerificationReview> {
    return this.decisions.return(principal, params.id, body, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformVerificationApprove)
  @HttpCode(200)
  @Post('verifications/:id/approve')
  approve(
    @Param() params: RequestParams<typeof platformVerificationApprove>,
    @Body() body: RequestBody<typeof platformVerificationApprove>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VerificationReview> {
    return this.decisions.approve(principal, params.id, body, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformVerificationStop)
  @HttpCode(200)
  @Post('verifications/:id/stop')
  stop(
    @Param() params: RequestParams<typeof platformVerificationStop>,
    @Body() body: RequestBody<typeof platformVerificationStop>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VerificationReview> {
    return this.decisions.stop(principal, params.id, body, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformVerificationReopen)
  @HttpCode(200)
  @Post('verifications/:id/reopen')
  reopen(
    @Param() params: RequestParams<typeof platformVerificationReopen>,
    @Body() body: RequestBody<typeof platformVerificationReopen>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VerificationReview> {
    return this.decisions.reopen(principal, params.id, body, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformPlace)
  @Get('places/:id')
  place(
    @Param() params: RequestParams<typeof platformPlace>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PlaceReview> {
    return this.places.read(principal, params.id, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformPlaceCheck)
  @HttpCode(200)
  @Post('places/:id/check')
  check(
    @Param() params: RequestParams<typeof platformPlaceCheck>,
    @Body() body: RequestBody<typeof platformPlaceCheck>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PlaceReview> {
    return this.places.check(principal, params.id, body, request.requestId);
  }
}
