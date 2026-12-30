// The booking form's state, reads and save (slice A-04-07 part 2; `A04Book`). One client id per
// booking, kept across retries of the same booking and replaced only after `appointment_id_taken`
// or a new booking; a reschedule sends the `updatedAt` it read. Free time is asked for the chosen
// doctor, type and date (ids and dates only); a refusal reloads it, strikes a taken start through
// and says why (model.ts `outcomeOf`). Offline: nothing is sent and nothing is queued.
import { onlineManager, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { isSupport } from '../../guard.ts';
import { holds } from '../../patients/data.ts';
import { useShell } from '../../providers.tsx';
import {
  type AppointmentCard,
  type AppointmentDetail,
  appointmentsKey,
  type BookingSource,
  createAppointment,
  newAppointmentId,
  type Result,
  rescheduleAppointment,
  useBookingDoctors,
  useFreeTime,
  usePatientAppointments,
  useRooms,
  useTypes,
} from '../data.ts';
import { dayIn, todayIn, wallClock } from '../time.ts';
import type { BookAppointmentProps, BookPatient } from './book-appointment.tsx';
import {
  dayOf,
  type FieldErrors,
  isOfPlan,
  type Notice,
  outcomeOf,
  ownLengthOf,
  type Pick,
  presetDoctor,
  presetType,
  slotsOf,
  typesOf,
  withOwnNumber,
} from './model.ts';

export const DEFAULT_ZONE = 'Asia/Damascus';

/** The browser's online state, as the query library follows it. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    (listener) => onlineManager.subscribe(listener),
    () => onlineManager.isOnline() && navigator.onLine,
  );
}

export function useBooking(props: BookAppointmentProps) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const session = useSignedIn();
  const tenantId = session?.tenantId ?? '';
  const moving = props.reschedule ?? null;
  const canOverbook = holds(session, 'appointments.overbook') && !isSupport(session);
  const ownOnly = !holds(session, 'schedules.manage');

  const doctors = useBookingDoctors(tenantId, props.branchId, true);
  const types = useTypes(tenantId, true);
  const rooms = useRooms(tenantId, props.branchId, true);

  const [patient, setPatient] = useState<BookPatient | null>(props.patient ?? null);
  const card = usePatientAppointments(tenantId, patient?.id ?? null);
  const [doctorId, setDoctorId] = useState<string | null>(null);
  const [typeId, setTypeId] = useState<string | null>(null);
  const [typeChosen, setTypeChosen] = useState(moving !== null);
  const [date, setDate] = useState(
    props.defaults?.date ?? (moving ? dayIn(moving.start, DEFAULT_ZONE) : todayIn(DEFAULT_ZONE)),
  );
  const [pick, setPick] = useState<Pick | null>(null);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [overbook, setOverbook] = useState(false);
  const [note, setNote] = useState('');
  const [source, setSource] = useState<BookingSource>('phone');
  // A visit has one follow-up: «موعد آخر للمريض نفسه» after it is a plain booking.
  const [followUpOf, setFollowUpOf] = useState(props.followUpOfVisitId);
  // So are the treatments of a plan: booked once.
  const [plan, setPlan] = useState(props.plan);
  /** The length it keeps whatever its type: that of the plan, or the one it is moved with. */
  const ownLength = moving ? ownLengthOf(moving, types.data, typeId) : (plan?.minutes ?? undefined);
  const [id, setId] = useState(newAppointmentId);
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const [notice, setNotice] = useState<Notice | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<AppointmentCard | null>(null);
  const online = useOnline();

  // The doctor: the asked one (or the moved appointment's) when it has hours, else the first.
  const doctorList = doctors.data ?? [];
  /** The member books with themselves alone: the choice is made. */
  const isOwnList = ownOnly && doctorList.length === 1;
  const isDentistOff =
    plan !== undefined &&
    doctorList.length > 0 &&
    !doctorList.some((d) => d.memberId === props.defaults?.doctorId && d.hasSchedule);
  useEffect(() => {
    // Treatments of a plan go to nobody but its dentist unless the member says so.
    if (doctorId !== null || doctorList.length === 0 || (isDentistOff && !isOwnList)) return;
    setDoctorId(presetDoctor(doctorList, moving?.doctor.memberId ?? props.defaults?.doctorId));
  }, [doctorList, doctorId, moving, props.defaults?.doctorId, isDentistOff, isOwnList]);

  // The type: the moved appointment's, else the patient's last with this doctor (improvement 11).
  const offered = typesOf(types.data ?? [], doctorId);
  const asked = offered.find((t) => t.id === props.defaults?.typeId);
  const preset = asked
    ? { typeId: asked.id, auto: false }
    : presetType(offered, doctorId, card.data?.lastTypeIdByDoctor);
  useEffect(() => {
    if (doctorId === null) return;
    if (moving && typeId === null) setTypeId(moving.type.id);
    else if (!typeChosen && preset.typeId !== typeId && !card.isLoading) setTypeId(preset.typeId);
  }, [doctorId, moving, typeChosen, preset.typeId, typeId, card.isLoading]);

  const free = useFreeTime(
    tenantId,
    doctorId !== null && typeId !== null
      ? {
          ...{ branchId: props.branchId, doctorId, typeId, from: date, to: date },
          ...{ includeTaken: overbook, durationMinutes: ownLength },
        }
      : null,
  );
  const zone = free.data?.timeZone ?? DEFAULT_ZONE;
  const day = withOwnNumber(dayOf(free.data, date), moving, doctorId, zone);
  const slots = slotsOf(day, zone, gone);

  // A start given by the caller (a pressed band) is picked once it is offered.
  const [startUsed, setStartUsed] = useState(false);
  useEffect(() => {
    const start = props.defaults?.start;
    if (startUsed || start === undefined || !free.data) return;
    setStartUsed(true);
    if (slots.some((s) => s.start === start && s.state === 'free'))
      setPick({ kind: 'slot', start });
  }, [startUsed, props.defaults?.start, free.data, slots]);

  const reload = () => {
    void free.refetch();
  };

  async function send(): Promise<Result<AppointmentCard | AppointmentDetail> | null> {
    if (!pick || doctorId === null || typeId === null) return null;
    const when =
      pick.kind === 'slot'
        ? { start: pick.start, queue: null }
        : { start: null, queue: { date: pick.date, shiftId: pick.shiftId } };
    const room = pick.kind === 'slot' ? roomId : null;
    if (moving) {
      return rescheduleAppointment(shell.api, moving.id, {
        doctorId,
        typeId,
        ...when,
        roomId: room,
        overbook,
        expectedUpdatedAt: moving.updatedAt,
      });
    }
    if (!patient) return null;
    return createAppointment(shell.api, {
      id,
      patientId: patient.id,
      branchId: props.branchId,
      doctorId,
      typeId,
      ...when,
      roomId: room,
      note: note.trim() === '' ? null : note.trim(),
      source,
      overbook,
      ...(followUpOf === undefined ? {} : { followUpOfVisitId: followUpOf }),
      ...(plan === undefined ? {} : { planItemIds: plan.itemIds }),
      ...(plan === undefined || plan.minutes === null ? {} : { durationMinutes: plan.minutes }),
    });
  }

  async function save(): Promise<'saved' | 'moved' | 'refused' | 'closed' | null> {
    if (!online) return null;
    setSaving(true);
    setErrors({});
    setNotice(null);
    const result = await send();
    setSaving(false);
    if (result === null) return null;
    if (result.kind === 'ok') {
      void queryClient.invalidateQueries({ queryKey: appointmentsKey(tenantId) });
      if (moving) {
        props.onRescheduled?.(result.value as AppointmentDetail);
        return 'moved';
      }
      setSaved(result.value);
      props.onBooked?.();
      return 'saved';
    }
    if (result.kind === 'noAnswer') {
      setNotice({ kind: 'noAnswer' });
      return 'refused';
    }
    const time = pick?.kind === 'slot' ? wallClock(pick.start, zone) : null;
    const outcome = outcomeOf(result, time);
    if (outcome.kind === 'fields') {
      setErrors(outcome.errors);
      if (outcome.reload) reload();
      return 'refused';
    }
    setNotice(outcome.notice);
    if (outcome.notice.kind === 'slotTaken' && pick?.kind === 'slot') {
      const taken = pick.start;
      setGone((g) => new Set([...g, taken]));
    }
    if (isOfPlan(outcome.notice)) plan?.onRefused();
    if (outcome.clearPick) setPick(null);
    if (outcome.newId === true) setId(newAppointmentId());
    if (outcome.overbookOff === true) setOverbook(false);
    if (outcome.clearPatient === true) setPatient(null);
    if (outcome.notice.kind === 'forbidden') {
      void doctors.refetch();
      void types.refetch();
    }
    if (outcome.reload) reload();
    return outcome.close === true ? 'closed' : 'refused';
  }

  /** «موعد آخر للمريض نفسه»: the same patient, a fresh booking. */
  function another() {
    setSaved(null);
    setPick(null);
    setNotice(null);
    setNote('');
    setFollowUpOf(undefined);
    setPlan(undefined);
    setId(newAppointmentId());
    void free.refetch();
  }

  return {
    tenantId,
    moving,
    canOverbook,
    ownOnly,
    doctors,
    types,
    rooms,
    card,
    offered,
    plan,
    /** The dentist of that plan has no hours here. */
    isDentistOff,
    isOwnList,
    ownLength,
    typeAuto: !typeChosen && preset.auto && preset.typeId === typeId,
    free,
    zone,
    day,
    slots,
    online,
    state: {
      patient,
      doctorId,
      typeId,
      date,
      pick,
      roomId,
      overbook,
      note,
      source,
      notice,
      errors,
      saving,
      saved,
    },
    set: {
      patient: (p: BookPatient | null) => {
        setPatient(p);
        setNotice(null);
        setTypeChosen(moving !== null);
      },
      doctor: (v: string) => {
        setDoctorId(v);
        setPick(null);
        setTypeChosen(false);
        setGone(new Set());
      },
      type: (v: string) => {
        setTypeId(v);
        setTypeChosen(true);
        setPick(null);
      },
      date: (v: string) => {
        setDate(v);
        setPick(null);
      },
      pick: (p: Pick | null) => {
        setPick(p);
        setRoomId(null);
        setErrors({});
      },
      room: setRoomId,
      overbook: (on: boolean) => {
        setOverbook(on);
        setPick(null);
      },
      note: setNote,
      source: setSource,
    },
    save,
    another,
    reload,
  };
}

export type Booking = ReturnType<typeof useBooking>;
