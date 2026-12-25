import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/gate_state.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/data/appointments/saved_appointment.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// The kept appointments of today and after.
final StreamProvider<SavedAppointments> savedAppointmentsProvider =
    StreamProvider.autoDispose(
      (ref) => ref
          .watch(storeProvider)
          .watchDocs(SavedAppointment.kind)
          .map(
            (docs) => savedAppointmentsOf(
              docs,
              from: clinicDayStart(ref.read(nowProvider)()),
            ),
          ),
    );

/// «مواعيدي المحفوظة»: what this phone last knew, when the app cannot ask.
class SavedScreen extends ConsumerWidget {
  /// The kept appointments.
  const new({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final spacing = context.shifa.spacing;
    final words = context.words;
    final saved = ref.watch(savedAppointmentsProvider);
    final tooOld = ref.watch(
      appGateProvider.select((state) => state.gate is GateUpdate),
    );
    final now = ref.watch(nowProvider)();
    return Column(
      children: [
        ShifaAppBar(
          title: words.patientAppSavedTitle,
          backLabel: words.patientAppBack,
          onBack: () => context.pop(),
        ),
        Expanded(
          child: switch (saved) {
            AsyncValue(value: SavedAppointments(:final items, :final savedAt))
                when items.isNotEmpty && savedAt != null =>
              ListView.separated(
                padding: EdgeInsetsDirectional.symmetric(
                  horizontal: spacing.space4,
                  vertical: spacing.space5,
                ),
                itemCount: items.length + 1,
                separatorBuilder: (_, i) => SizedBox(
                  height: i == items.length - 1
                      ? spacing.space5
                      : spacing.space3,
                ),
                itemBuilder: (context, i) => i < items.length
                    ? _card(words, items[i], now, ref)
                    : _AsOf(savedAt: savedAt, tooOld: tooOld),
              ),
            AsyncValue(isLoading: true) => const SizedBox.shrink(),
            _ => SingleChildScrollView(
              padding: EdgeInsetsDirectional.all(spacing.space4),
              child: ShifaEmptyState(
                glyph: ShifaGlyphs.calendar,
                title: words.patientAppSavedEmptyTitle,
                text: words.patientAppSavedEmptyText,
              ),
            ),
          },
        ),
      ],
    );
  }

  static Widget _card(
    AppWords words,
    SavedAppointment item,
    DateTime now,
    WidgetRef ref,
  ) => Stacked(
    gap: ShifaTokens.space2,
    children: [
      ShifaAppointmentCard(
        when: appointmentWhen(words, item.startsAt, now),
        person: item.person,
        doctor: item.doctor,
        place: item.place,
        status: switch (item.status) {
          // Confirming is not possible here: it is not asked for.
          SavedAppointmentStatus.booked ||
          SavedAppointmentStatus.toConfirm => null,
          SavedAppointmentStatus.confirmed => ShifaBadge(
            label: words.patientAppAppointmentConfirmed,
            tone: ShifaStatusTone.success,
          ),
          SavedAppointmentStatus.waiting => ShifaBadge(
            label: words.patientAppAppointmentWaiting,
            tone: ShifaStatusTone.warning,
          ),
          SavedAppointmentStatus.cancelled => ShifaBadge(
            label: words.patientAppAppointmentCancelled,
            tone: ShifaStatusTone.neutral,
          ),
        },
      ),
      if (item.phone case final phone?)
        ButtonRow(
          children: [
            ShifaButton(
              label: words.patientAppCallClinic,
              variant: ShifaButtonVariant.ghost,
              icon: const ShifaGlyph(ShifaGlyphs.phone),
              onPressed: () => unawaited(
                ref.read(phoneProvider).open(Uri(scheme: 'tel', path: phone)),
              ),
            ),
          ],
        ),
    ],
  );
}

class _AsOf extends StatelessWidget {
  const new({required this.savedAt, required this.tooOld});

  final DateTime savedAt;
  final bool tooOld;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final date = '\u2066${dateText(clinicTime(savedAt))}\u2069';
    return Text(
      tooOld
          ? context.words.patientAppSavedAsOfUpdate(date: date)
          : context.words.patientAppSavedAsOf(date: date),
      style: shifa.typography.paragraphData.copyWith(
        color: shifa.colors.textMuted,
      ),
    );
  }
}
