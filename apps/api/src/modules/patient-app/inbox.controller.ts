// «الإشعارات» and «أجهزتي» (spec A-11b criteria 2, 28 to 30, 43, 62, 63; slice A-11b-04).
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  type InboxList,
  type InboxUnread,
  type MyDeviceList,
  patientDeviceEnd,
  patientDeviceSave,
  patientDevices,
  patientDeviceTest,
  patientInbox,
  patientInboxRead,
  patientPushReceipts,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
  type TestPush,
  type ThisDevice,
} from '@shifa/contracts';
import { CurrentPatient, PatientOnly, type PatientPrincipal } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { Devices } from './devices.service.ts';
import { Inboxes } from './inbox.service.ts';

@Controller('patient/inbox')
export class InboxController {
  constructor(@Inject(Inboxes) private readonly inboxes: Inboxes) {}

  @PatientOnly()
  @Contract(patientInbox)
  @Get()
  list(
    @CurrentPatient() patient: PatientPrincipal,
    @Query() query: RequestQuery<typeof patientInbox>,
  ): Promise<InboxList> {
    return this.inboxes.list(patient, query.cursor);
  }

  @PatientOnly()
  @Contract(patientInboxRead)
  @HttpCode(200)
  @Post('read')
  read(
    @CurrentPatient() patient: PatientPrincipal,
    @Body() body: RequestBody<typeof patientInboxRead>,
  ): Promise<InboxUnread> {
    return this.inboxes.read(patient, body);
  }
}

@Controller('patient/devices')
export class DevicesController {
  constructor(@Inject(Devices) private readonly devices: Devices) {}

  @PatientOnly()
  @Contract(patientDevices)
  @Get()
  list(@CurrentPatient() patient: PatientPrincipal): Promise<MyDeviceList> {
    return this.devices.list(patient);
  }

  @PatientOnly()
  @Contract(patientDeviceSave)
  @Put('current')
  save(
    @CurrentPatient() patient: PatientPrincipal,
    @Body() body: RequestBody<typeof patientDeviceSave>,
  ): Promise<ThisDevice> {
    return this.devices.save(patient, body);
  }

  @PatientOnly()
  @Contract(patientDeviceTest)
  @HttpCode(200)
  @Post('current/test')
  test(@CurrentPatient() patient: PatientPrincipal): Promise<TestPush> {
    return this.devices.test(patient);
  }

  @PatientOnly()
  @Contract(patientPushReceipts)
  @HttpCode(204)
  @Post('receipts')
  receipts(
    @CurrentPatient() patient: PatientPrincipal,
    @Body() body: RequestBody<typeof patientPushReceipts>,
  ): Promise<void> {
    return this.devices.receipts(patient, body.messageIds);
  }

  @PatientOnly()
  @Contract(patientDeviceEnd)
  @Delete(':id')
  end(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientDeviceEnd>,
    @ClientRequest() request: RequestMeta,
  ): Promise<MyDeviceList> {
    return this.devices.end(patient, params.id, request.requestId);
  }
}
