// The online-booking bounded context (spec A-11a; ADR-0063; slice A-11a-04): a time held for some
// minutes, the booking of a patient who proved their phone, what they change of it, and the clinic's
// answer where a doctor approves. It owns `booking_hold`, `online_booking`, `chart_link` and
// `online_chart`; the appointments, charts and messages are their own modules'.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import { OnlineBookings } from './bookings.service.ts';
import { HoldsController } from './holds.controller.ts';
import { Holds } from './holds.service.ts';
import { MyAnswers } from './my-answers.service.ts';
import { MyAppointments } from './my-appointments.service.ts';
import { MyAppointmentsController, MyBookingsController } from './my-bookings.controller.ts';
import { MyChanges } from './my-changes.service.ts';
import { MyPlaces } from './my-places.ts';
import { MyTurns } from './my-turns.service.ts';
import { RequestSweep } from './request-sweep.ts';
import { OnlinePatientsController, OnlineRequestsController } from './requests.controller.ts';
import { OnlineRequests } from './requests.service.ts';
import { SignInController } from './sign-in.controller.ts';
import { SimilarPatients } from './similar.service.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class OnlineBookingModule {
  /** The registered modules it books with: the proof of a phone, the account and the clinic's page. */
  static register({
    identity,
    patientAccount,
    publicPage,
  }: {
    identity: Import;
    patientAccount: Import;
    publicPage: Import;
  }): DynamicModule {
    return {
      module: OnlineBookingModule,
      imports: [identity, patientAccount, publicPage],
      controllers: [
        HoldsController,
        SignInController,
        MyBookingsController,
        MyAppointmentsController,
        OnlineRequestsController,
        OnlinePatientsController,
      ],
      providers: [
        Holds,
        MyPlaces,
        OnlineBookings,
        MyAppointments,
        MyChanges,
        MyAnswers,
        MyTurns,
        OnlineRequests,
        SimilarPatients,
        RequestSweep,
      ],
      // The patient app reads the same appointments (A-11b-04).
      exports: [MyAppointments, MyChanges, MyPlaces, MyTurns],
    };
  }
}
