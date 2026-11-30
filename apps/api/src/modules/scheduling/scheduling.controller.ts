// The scheduling setup routes (spec A-04 criteria 2, 3; slice A-04-02): rooms and appointment
// types. Every write is the owner's (`scheduling.setup.manage`); the lists are read by every
// booking role (`appointments.manage`, A-04-04 books with them), archived ones and other branches'
// rooms only with `scheduling.setup.manage` (a support session holds the owner's grants, read
// only). Every handler takes the scope the guard checked (@CurrentScope()).
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  type AppointmentType,
  type AppointmentTypeList,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
  type Room,
  type RoomList,
  schedulingRoomsArchive,
  schedulingRoomsCreate,
  schedulingRoomsList,
  schedulingRoomsOrder,
  schedulingRoomsRestore,
  schedulingRoomsUpdate,
  schedulingTypesArchive,
  schedulingTypesCreate,
  schedulingTypesList,
  schedulingTypesRestore,
  schedulingTypesStarter,
  schedulingTypesUpdate,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  PermissionCheck,
  type Principal,
  type RequestScope,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { type RoomReader, RoomsService } from './rooms.service.ts';
import { AppointmentTypesService } from './types.service.ts';

@Controller('scheduling')
export class SchedulingController {
  constructor(
    @Inject(RoomsService) private readonly rooms: RoomsService,
    @Inject(AppointmentTypesService) private readonly types: AppointmentTypesService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  /** The owner's view, or the branches a booking role holds (null: clinic-wide). */
  #reader(principal: Principal): RoomReader {
    const setup = this.permissions.holds(principal, 'scheduling.setup.manage');
    const roles = principal.roles.filter(
      (r) => r.role !== 'platform_admin' && r.tenantId === principal.tenantId,
    );
    const clinicWide = roles.some((r) => r.branchId === null);
    return {
      setup,
      branches: clinicWide ? null : new Set(roles.flatMap((r) => (r.branchId ? [r.branchId] : []))),
    };
  }

  @RequirePermission('appointments.manage')
  @Contract(schedulingRoomsList)
  @Get('rooms')
  listRooms(
    @Query() query: RequestQuery<typeof schedulingRoomsList>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<RoomList> {
    return this.rooms.list(scope, this.#reader(principal), query.branchId, query.archived);
  }

  @RequirePermission('scheduling.setup.manage')
  @Contract(schedulingRoomsCreate)
  @Post('rooms')
  createRoom(
    @Body() body: RequestBody<typeof schedulingRoomsCreate>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<Room> {
    return this.rooms.create(scope, body, request.requestId);
  }

  @RequirePermission('scheduling.setup.manage')
  @Contract(schedulingRoomsOrder)
  @Put('rooms/order')
  orderRooms(
    @Body() body: RequestBody<typeof schedulingRoomsOrder>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<RoomList> {
    return this.rooms.order(scope, body, request.requestId);
  }

  @RequirePermission('scheduling.setup.manage')
  @Contract(schedulingRoomsUpdate)
  @Patch('rooms/:id')
  updateRoom(
    @Param() params: RequestParams<typeof schedulingRoomsUpdate>,
    @Body() body: RequestBody<typeof schedulingRoomsUpdate>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<Room> {
    return this.rooms.update(scope, params.id, body, request.requestId);
  }

  @RequirePermission('scheduling.setup.manage')
  @Contract(schedulingRoomsArchive)
  @HttpCode(200)
  @Post('rooms/:id/archive')
  archiveRoom(
    @Param() params: RequestParams<typeof schedulingRoomsArchive>,
    @Body() body: RequestBody<typeof schedulingRoomsArchive>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<Room> {
    return this.rooms.archive(scope, params.id, body.expectedUpdatedAt, request.requestId);
  }

  @RequirePermission('scheduling.setup.manage')
  @Contract(schedulingRoomsRestore)
  @HttpCode(200)
  @Post('rooms/:id/restore')
  restoreRoom(
    @Param() params: RequestParams<typeof schedulingRoomsRestore>,
    @Body() body: RequestBody<typeof schedulingRoomsRestore>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<Room> {
    return this.rooms.restore(scope, params.id, body.expectedUpdatedAt, request.requestId);
  }

  @RequirePermission('appointments.manage')
  @Contract(schedulingTypesList)
  @Get('appointment-types')
  listTypes(
    @Query() query: RequestQuery<typeof schedulingTypesList>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<AppointmentTypeList> {
    const setup = this.permissions.holds(principal, 'scheduling.setup.manage');
    return this.types.list(scope, setup, query.archived);
  }

  @RequirePermission('scheduling.setup.manage')
  @Contract(schedulingTypesCreate)
  @Post('appointment-types')
  createType(
    @Body() body: RequestBody<typeof schedulingTypesCreate>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<AppointmentType> {
    return this.types.create(scope, body, request.requestId);
  }

  @RequirePermission('scheduling.setup.manage')
  @Contract(schedulingTypesStarter)
  @Post('appointment-types/starter')
  starterTypes(
    @Body() body: RequestBody<typeof schedulingTypesStarter>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<AppointmentTypeList> {
    return this.types.starter(scope, body.set, request.requestId);
  }

  @RequirePermission('scheduling.setup.manage')
  @Contract(schedulingTypesUpdate)
  @Patch('appointment-types/:id')
  updateType(
    @Param() params: RequestParams<typeof schedulingTypesUpdate>,
    @Body() body: RequestBody<typeof schedulingTypesUpdate>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<AppointmentType> {
    return this.types.update(scope, params.id, body, request.requestId);
  }

  @RequirePermission('scheduling.setup.manage')
  @Contract(schedulingTypesArchive)
  @HttpCode(200)
  @Post('appointment-types/:id/archive')
  archiveType(
    @Param() params: RequestParams<typeof schedulingTypesArchive>,
    @Body() body: RequestBody<typeof schedulingTypesArchive>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<AppointmentType> {
    return this.types.archive(scope, params.id, body.expectedUpdatedAt, request.requestId);
  }

  @RequirePermission('scheduling.setup.manage')
  @Contract(schedulingTypesRestore)
  @HttpCode(200)
  @Post('appointment-types/:id/restore')
  restoreType(
    @Param() params: RequestParams<typeof schedulingTypesRestore>,
    @Body() body: RequestBody<typeof schedulingTypesRestore>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<AppointmentType> {
    return this.types.restore(scope, params.id, body.expectedUpdatedAt, request.requestId);
  }
}
