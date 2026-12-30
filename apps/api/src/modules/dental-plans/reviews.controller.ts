// The routes of «حسابات تحتاج مراجعة» (spec B-02b criterion 11; slices B-02-07, B-02-08). Its list is
// read in any clinic; what ends a row needs `pack.dental`.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Query } from '@nestjs/common';
import {
  billingReviewEnd,
  billingReviewPrices,
  billingReviews,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
  type ReviewDone,
  type ReviewPrices,
  type Reviews,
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
import { DENTAL_PACK } from '../clinical/index.ts';
import { ReviewsService } from './reviews.service.ts';

@Controller('billing/reviews')
export class ReviewsController {
  constructor(
    @Inject(ReviewsService) private readonly reviews: ReviewsService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #who(scope: RequestScope, principal: Principal) {
    return { scope, principal, permissions: this.permissions };
  }

  @RequirePermission('billing.charge')
  @Contract(billingReviews)
  @Get()
  waiting(
    @Query() query: RequestQuery<typeof billingReviews>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Reviews> {
    return this.reviews.list(this.#who(scope, principal), query.branchId, request.requestId);
  }

  @RequirePermission('billing.charge')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(billingReviewPrices)
  @Get(':id/prices')
  prices(
    @Param() params: RequestParams<typeof billingReviewPrices>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ReviewPrices> {
    return this.reviews.prices(this.#who(scope, principal), params.id, request.requestId);
  }

  @RequirePermission('billing.charge')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(billingReviewEnd)
  @HttpCode(200)
  @Post(':id/end')
  end(
    @Param() params: RequestParams<typeof billingReviewEnd>,
    @Body() body: RequestBody<typeof billingReviewEnd>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ReviewDone> {
    return this.reviews.end(this.#who(scope, principal), params.id, body, request.requestId);
  }
}
