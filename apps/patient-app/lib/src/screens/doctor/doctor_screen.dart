import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/booking.dart';
import 'package:patient_app/src/app/doctors.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/session.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/booking/booking_repository.dart';
import 'package:patient_app/src/data/doctors/doctors_repository.dart';
import 'package:patient_app/src/data/doctors/free_time.dart';
import 'package:patient_app/src/data/doctors/pages.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';
import 'package:patient_app/src/screens/doctor/doctor_parts.dart';
import 'package:patient_app/src/screens/doctor/doctor_words.dart';
import 'package:patient_app/src/screens/doctor/free_days.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// A doctor's page: who, where, and the nearest times (board `A11bDoctor`).
class DoctorScreen extends ConsumerStatefulWidget {
  /// Of the doctor [at].
  const new(this.at, {super.key});

  /// Which one.
  final DoctorAt at;

  @override
  ConsumerState<DoctorScreen> createState() => _DoctorScreenState();
}

class _DoctorScreenState extends ConsumerState<DoctorScreen> with Pressing {
  /// The branch chosen here.
  String? _branch;

  /// The day whose times are shown; the first open one until another is.
  DateTime? _day;

  DoctorAt _in(String? branch) =>
      (address: widget.at.address, slug: widget.at.slug, branch: branch);

  Future<void> _book(DoctorPage page, [Pick? pick]) async {
    final begun = await press(
      name: pick == null ? 'main' : 'pick',
      () => ref.read(bookingProvider.notifier).begin(page, pick: pick),
    );
    if (begun && mounted) unawaited(context.push(Routes.book));
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final first = ref.watch(doctorPageProvider(widget.at));
    final base = first.value;
    if (base == null) {
      return AppPage(
        title: words.patientAppDoctorTitle,
        fallback: Routes.search,
        children: [
          if (first.error case final error? when !first.isLoading)
            _Failed(
              error: AppError.from(error),
              onRetry: () async =>
                  ref.refresh(doctorPageProvider(widget.at).future).ignore(),
            )
          else
            const Shapes(count: 2),
        ],
      );
    }
    final branch = _branch ?? base.branches.firstOrNull?.branch.slug;
    // One that has to be chosen first has a page of its own.
    final chosen = base.branch == null && branch != null
        ? ref.watch(doctorPageProvider(_in(branch)))
        : first;
    // Every page shows one branch: without it there is nothing to book.
    final page = chosen.value?.branch == null ? null : chosen.value;
    final signedIn = ref.watch(sessionProvider) == SessionState.open;
    final doctor = base.doctor;
    return AppPage(
      title: words.patientAppDoctorTitle,
      fallback: Routes.search,
      actions: [
        if (signedIn)
          ShifaFavouriteButton(
            selected: ref.watch(
              favouritesProvider.select((f) => f.value?.has(doctor) ?? false),
            ),
            onSelected: (on) => unawaited(
              KeepDoctor(context, ref)(
                doctor.address,
                doctor.slug,
                doctor.name,
                on: on,
              ),
            ),
          ),
      ],
      foot: page == null ? const [] : _foot(page),
      children: [
        DoctorHead(doctor),
        if (base.branches.isNotEmpty) _branches(base, branch),
        if (page != null)
          ..._page(page)
        else if (chosen.error case final error? when !chosen.isLoading)
          FailedNotice(
            error: AppError.from(error),
            onRetry: () async =>
                ref.refresh(doctorPageProvider(_in(branch)).future).ignore(),
          )
        else
          const Shapes(count: 1),
      ],
    );
  }

  List<Widget> _foot(DoctorPage page) {
    final words = context.words;
    final phone = page.phone;
    if (page.doctor.online) {
      return [
        if (page.days.isNotEmpty)
          MainButton(
            words.patientAppDoctorBook,
            () => _book(page),
            busy: pressed == 'main',
          ),
      ];
    }
    return [
      if (phone != null)
        MainButton(
          words.patientAppCallClinic,
          () => dial(ref, phone),
          glyph: ShifaGlyphs.phone,
        ),
    ];
  }

  Widget _branches(DoctorPage base, String? chosen) {
    final words = context.words;
    final now = ref.read(nowProvider)();
    return Stacked(
      children: [
        Say.heading(words.patientAppDoctorBranches),
        for (final (:branch, :next) in base.branches)
          ShifaOption(
            title: branch.name,
            detail: base.doctor.online ? words.nearest(next, now) : null,
            selected: branch.slug == chosen,
            onSelected: () => setState(() {
              _branch = branch.slug;
              _day = null;
            }),
          ),
      ],
    );
  }

  List<Widget> _page(DoctorPage page) {
    final words = context.words;
    final about = page.doctor.about;
    return [
      if (!page.doctor.online)
        ShifaNotice(
          tone: ShifaStatusTone.info,
          glyph: ShifaGlyphs.phone,
          title: words.patientAppPhoneOnlyTitle,
          text: words.phoneHours(page.branch!),
        )
      else if (page.days.isEmpty)
        ..._nothing(page)
      else
        _times(page),
      PlaceCard(page),
      if (about != null && about.isNotEmpty)
        Stacked(
          children: [Say.heading(words.patientAppDoctorAbout), Say(about)],
        ),
    ];
  }

  Widget _times(DoctorPage page) {
    final words = context.words;
    final now = ref.read(nowProvider)();
    final open = _day ?? page.days.where((day) => day.open).firstOrNull?.start;
    final byNumber = page.days.every((day) => day.times.isEmpty);
    return Stacked(
      children: [
        Say.heading(
          page.doctor.online && byNumber
              ? words.patientAppDoctorTimes
              : words.patientAppDoctorNearest,
        ),
        Say.quiet(
          byNumber
              ? words.patientAppDoctorQueueHint
              : words.patientAppDoctorNearestHint,
        ),
        FreeDaysView(
          days: page.days,
          open: open,
          now: now,
          onDay: (day) => setState(() => _day = day.start),
          onPick: (pick) => _book(page, pick),
        ),
      ],
    );
  }

  List<Widget> _nothing(DoctorPage page) {
    final words = context.words;
    final next = page.next;
    final now = ref.read(nowProvider)();
    return [
      switch (next?.kind) {
        NearestKind.none => ShifaNotice(
          tone: ShifaStatusTone.info,
          glyph: ShifaGlyphs.calendar,
          title: words.patientAppDoctorFullTitle(
            count: switch (next!.searchedUntil) {
              null => 0,
              final until => until.difference(clinicDayStart(now)).inDays,
            },
          ),
          text: words.patientAppDoctorFullText,
        ),
        NearestKind.full => ShifaNotice(
          tone: ShifaStatusTone.info,
          glyph: ShifaGlyphs.hourglass,
          title: words.patientAppNextFull,
          text: next!.at == null
              ? words.patientAppNumbersFullCall
              : words.patientAppNumbersFullOpens(
                  when: words.near(next.at!, now),
                ),
        ),
        _ => ShifaNotice(
          tone: ShifaStatusTone.warning,
          title: words.patientAppTimesUnreadTitle,
          text: words.patientAppTimesUnreadText,
        ),
      },
      if (page.others.isNotEmpty)
        Stacked(
          children: [
            Say.heading(words.patientAppDoctorSameClinic),
            ShifaRowList(
              rows: [
                for (final other in page.others)
                  ShifaRow(
                    title: other.name,
                    subtitle: words.specialtyName(other.specialty),
                    leading: ShifaAvatar(name: other.name, decorative: true),
                    onPressed: () => context.push(
                      Routes.doctor(widget.at.address, other.slug),
                    ),
                  ),
              ],
            ),
          ],
        ),
    ];
  }
}

class _Failed extends StatelessWidget {
  const new({required this.error, required this.onRetry});

  final AppError error;
  final Future<void> Function() onRetry;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    return switch (error) {
      RefusedError(status: 404) => ShifaEmptyState(
        glyph: ShifaGlyphs.person,
        title: words.patientAppDoctorGoneTitle,
        text: words.patientAppDoctorGoneText,
        action: ShifaButton(
          label: words.patientAppDoctorOther,
          variant: ShifaButtonVariant.primary,
          onPressed: () => context.go(Routes.search),
        ),
      ),
      ServerError() => ShifaEmptyState(
        glyph: ShifaGlyphs.warning,
        title: words.patientAppDoctorErrorTitle,
        text: words.patientAppDoctorErrorText,
        action: ShifaButton(
          label: words.patientAppRetry,
          variant: ShifaButtonVariant.primary,
          onPressed: () => unawaited(onRetry()),
        ),
      ),
      _ => FailedNotice(error: error, onRetry: onRetry),
    };
  }
}

const _week = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/// When a clinic that books by phone answers it.
extension PhoneHours on AppWords {
  /// «بين 09:00 و17:00، عدا الجمعة.» where every open day has one and the
  /// same range; else to call while it is open.
  String phoneHours(Branch branch) {
    final open = {
      for (final MapEntry(:key, :value) in branch.week.entries)
        if (value.isNotEmpty) key: value,
    };
    final ranges = open.values.map((day) => day.join(',')).toSet();
    if (ranges.length != 1 || open.values.first.length != 1) {
      return patientAppPhoneOnlyText;
    }
    final (:from, :to) = open.values.first.single;
    final closed = [
      for (final (i, day) in _week.indexed)
        if (!open.containsKey(i)) patientAppWeekday(day: day),
    ];
    return closed.isEmpty
        ? patientAppPhoneOnlyHours(from: ltr(from), to: ltr(to))
        : patientAppPhoneOnlyHoursBut(
            from: ltr(from),
            to: ltr(to),
            days: closed.join(' و'),
          );
  }
}
