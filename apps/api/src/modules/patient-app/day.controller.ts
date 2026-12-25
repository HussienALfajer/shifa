// The day of an appointment (spec A-11b criteria 15 to 20, 40, 46, 47, 59, 68, 75; slice A-11b-04):
// «الرئيسية», when to be told, arriving by the code on the branch's screen, and the live channel.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put } from '@nestjs/common';
import {
  type CheckInResult,
  type MyTurn,
  type PatientHome,
  type PatientRealtimeToken,
  patientCheckIn,
  patientHome,
  patientRealtimeToken,
  patientTurnAlerts,
  type RequestBody,
  type RequestParams,
} from '@shifa/contracts';
import { CurrentPatient, PatientOnly, type PatientPrincipal } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { MyTurns } from '../online-booking/index.ts';
import { CheckIns } from './check-ins.service.ts';
import { Homes } from './home.service.ts';
import { LiveChannels } from './live-channels.service.ts';

@Controller('patient')
export class PatientDayController {
  constructor(
    @Inject(Homes) private readonly homes: Homes,
    @Inject(MyTurns) private readonly turns: MyTurns,
    @Inject(CheckIns) private readonly checkIns: CheckIns,
    @Inject(LiveChannels) private readonly live: LiveChannels,
  ) {}

  @PatientOnly()
  @Contract(patientHome)
  @Get('home')
  home(@CurrentPatient() patient: PatientPrincipal): Promise<PatientHome> {
    return this.homes.read(patient);
  }

  @PatientOnly()
  @Contract(patientTurnAlerts)
  @Put('appointments/:id/alerts')
  choose(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientTurnAlerts>,
    @Body() body: RequestBody<typeof patientTurnAlerts>,
  ): Promise<MyTurn> {
    return this.turns.save(patient, params.id, body);
  }

  @PatientOnly()
  @Contract(patientCheckIn)
  @HttpCode(200)
  @Post('check-in')
  checkIn(
    @CurrentPatient() patient: PatientPrincipal,
    @Body() body: RequestBody<typeof patientCheckIn>,
    @ClientRequest() request: RequestMeta,
  ): Promise<CheckInResult> {
    return this.checkIns.arrive(patient, body, request.requestId);
  }

  @PatientOnly()
  @Contract(patientRealtimeToken)
  @Get('realtime-token')
  token(@CurrentPatient() patient: PatientPrincipal): Promise<PatientRealtimeToken> {
    return this.live.token(patient);
  }
}
