// The super admin's clinical list routes (spec A-07 criteria 60, 61; slice A-07-04).
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Query } from '@nestjs/common';
import {
  type ClinicalList,
  type ClinicalListDiff,
  type ClinicalListFound,
  type ClinicalListItems,
  type ClinicalLists,
  type ClinicalListVersion,
  type ClinicalListVersions,
  type HiddenClinicalList,
  platformClinicalListDiff,
  platformClinicalListEnable,
  platformClinicalListHide,
  platformClinicalListItems,
  platformClinicalListItemsSearch,
  platformClinicalListReview,
  platformClinicalLists,
  platformClinicalListVersions,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
} from '@shifa/contracts';
import { CurrentPrincipal, PlatformAdmin, type Principal } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { PlatformClinicalLists } from './platform-lists.service.ts';

@Controller('platform/clinical-lists')
export class ClinicalListsController {
  constructor(@Inject(PlatformClinicalLists) private readonly admin: PlatformClinicalLists) {}

  @PlatformAdmin()
  @Contract(platformClinicalLists)
  @Get()
  lists(
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ClinicalLists> {
    return this.admin.lists(principal, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformClinicalListVersions)
  @Get(':key/versions')
  versions(
    @Param() params: RequestParams<typeof platformClinicalListVersions>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ClinicalListVersions> {
    return this.admin.versions(principal, params.key, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformClinicalListItems)
  @Get(':key/versions/:version/items')
  items(
    @Param() params: RequestParams<typeof platformClinicalListItems>,
    @Query() query: RequestQuery<typeof platformClinicalListItems>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ClinicalListItems> {
    return this.admin.items(principal, params, query.page, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformClinicalListItemsSearch)
  @HttpCode(200)
  @Post(':key/versions/:version/items/search')
  itemsSearch(
    @Param() params: RequestParams<typeof platformClinicalListItemsSearch>,
    @Body() body: RequestBody<typeof platformClinicalListItemsSearch>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ClinicalListFound> {
    return this.admin.itemsSearch(principal, params, body, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformClinicalListDiff)
  @Get(':key/versions/:version/diff')
  diff(
    @Param() params: RequestParams<typeof platformClinicalListDiff>,
    @Query() query: RequestQuery<typeof platformClinicalListDiff>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ClinicalListDiff> {
    return this.admin.diff(principal, params, query.from, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformClinicalListReview)
  @HttpCode(200)
  @Post(':key/versions/:version/review')
  review(
    @Param() params: RequestParams<typeof platformClinicalListReview>,
    @Body() body: RequestBody<typeof platformClinicalListReview>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ClinicalListVersion> {
    return this.admin.review(principal, params, body, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformClinicalListEnable)
  @HttpCode(200)
  @Post(':key/versions/:version/enable')
  enable(
    @Param() params: RequestParams<typeof platformClinicalListEnable>,
    @Body() body: RequestBody<typeof platformClinicalListEnable>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ClinicalList> {
    return this.admin.enable(principal, params, body, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformClinicalListHide)
  @HttpCode(200)
  @Post(':key/hide')
  hide(
    @Param() params: RequestParams<typeof platformClinicalListHide>,
    @Body() body: RequestBody<typeof platformClinicalListHide>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<HiddenClinicalList> {
    return this.admin.hide(principal, params.key, body, request.requestId);
  }
}
