import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/doctors.dart';
import 'package:patient_app/src/app/messages.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/session.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/doctors/doctors.dart';
import 'package:patient_app/src/data/doctors/pages.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';
import 'package:patient_app/src/screens/doctor/doctor_words.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «طبيب موثّق».
ShifaBadge verifiedBadge(AppWords words) => ShifaBadge(
  label: words.patientAppVerified,
  tone: ShifaStatusTone.success,
  glyph: ShifaGlyphs.check,
);

/// Keeps a doctor or lets go of one, and says so with a way back.
class KeepDoctor {
  /// From a screen of [context].
  new(BuildContext context, WidgetRef ref)
    : _words = context.words,
      _favourites = ref.read(favouritesProvider.notifier),
      _messages = ref.read(messageProvider.notifier);

  final AppWords _words;
  final FavouritesNotifier _favourites;
  final Messages _messages;

  /// The doctor [slug] of [address], called [name].
  Future<void> call(
    String address,
    String slug,
    String name, {
    required bool on,
  }) async {
    try {
      await _favourites.choose(address, slug, on: on);
      _messages.say(
        Message(
          on
              ? _words.patientAppFavouriteAdded(name: name)
              : _words.patientAppFavouriteRemoved(name: name),
          actionLabel: _words.patientAppUndo,
          onAction: () => unawaited(call(address, slug, name, on: !on)),
        ),
      );
    } on Object catch (thrown) {
      final error = AppError.from(thrown);
      _messages.say(
        Message(
          isRefused(error, 'favourite_limit')
              ? _words.patientAppFavouriteLimit
              : errorWords(_words, error),
          tone: ShifaSnackbarTone.error,
        ),
      );
    }
  }
}

/// A doctor in a list: who, where, and the nearest time.
class DoctorCard extends ConsumerWidget {
  /// The card of [doctor].
  const new(this.doctor, {super.key});

  /// Whose.
  final Doctor doctor;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final signedIn = ref.watch(sessionProvider) == SessionState.open;
    final kept = ref.watch(
      favouritesProvider.select((kept) => kept.value?.has(doctor) ?? false),
    );
    return ShifaDoctorCard(
      name: doctor.name,
      specialty: words.specialtyName(doctor.specialty),
      place: words.placeOf(doctor),
      next: words.nextOf(doctor, ref.watch(nowProvider)()),
      status: doctor.verified ? verifiedBadge(words) : null,
      favourite: kept,
      // The favourites are the account's.
      onFavourite: signedIn
          ? (on) => unawaited(
              KeepDoctor(context, ref)(
                doctor.address,
                doctor.slug,
                doctor.name,
                on: on,
              ),
            )
          : null,
      onPressed: () =>
          unawaited(context.push(Routes.doctor(doctor.address, doctor.slug))),
    );
  }
}

/// The top of a doctor's page.
class DoctorHead extends StatelessWidget {
  /// Who [doctor] is.
  const new(this.doctor, {super.key});

  /// Whose page.
  final Doctor doctor;

  @override
  Widget build(BuildContext context) {
    final spacing = context.shifa.spacing;
    return Row(
      spacing: spacing.space3,
      children: [
        ShifaAvatar(
          name: doctor.name,
          size: ShifaAvatarSize.xl,
          decorative: true,
        ),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: spacing.space1,
            children: [
              Say.heading(doctor.name),
              Say.quiet(context.words.specialtyName(doctor.specialty)),
              if (doctor.verified) verifiedBadge(context.words),
            ],
          ),
        ),
      ],
    );
  }
}

/// «اتصل», with the number of [phone].
class CallButton extends ConsumerWidget {
  /// Dials [phone].
  const new(this.phone, {super.key});

  /// Whom.
  final String phone;

  @override
  Widget build(BuildContext context, WidgetRef ref) => ShifaButton(
    label: context.words.patientAppCall,
    icon: const ShifaGlyph(ShifaGlyphs.phone),
    onPressed: () => unawaited(dial(ref, phone)),
  );
}

/// Opens the phone's dialer at [phone].
Future<bool> dial(WidgetRef ref, String phone) =>
    ref.read(phoneProvider).open(Uri(scheme: 'tel', path: phone));

/// «الاتجاهات», to [pin] in the phone's map.
class DirectionsButton extends ConsumerWidget {
  /// The way to [pin].
  const new(this.pin, {super.key});

  /// Where to.
  final MapPin pin;

  Future<void> _open(AppWords words, WidgetRef ref) async {
    final messages = ref.read(messageProvider.notifier);
    final at = '${pin.lat},${pin.lng}';
    final opened = await ref
        .read(phoneProvider)
        .open(Uri.parse('geo:$at?q=$at'));
    if (!opened) messages.say(Message(words.patientAppNoMapHere));
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) => ShifaButton(
    label: context.words.patientAppDirections,
    icon: const ShifaGlyph(ShifaGlyphs.route),
    onPressed: () => unawaited(_open(context.words, ref)),
  );
}

/// Where the visit is and what it costs.
class PlaceCard extends StatelessWidget {
  /// Of [page], in its branch.
  const new(this.page, {super.key});

  /// Whose.
  final DoctorPage page;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final branch = page.branch!;
    final street = [
      ?branch.address,
      if (branch.landmark case final near?)
        words.patientAppLandmark(place: near),
    ].join('. ');
    final phone = page.phone;
    return ShifaCard(
      child: Stacked(
        gap: context.shifa.spacing.space4,
        children: [
          ShifaFacts(
            facts: [
              ShifaFact(
                ShifaGlyphs.buildings,
                words.clinicAt(page.doctor.clinic, branch.name),
                street.isEmpty ? null : street,
              ),
              if (page.doctor.online)
                ShifaFact(ShifaGlyphs.banknote, words.feeLine(page.doctor.fee)),
              if (!page.doctor.online && phone != null)
                ShifaFact(ShifaGlyphs.phone, phoneText(phone)),
            ],
          ),
          ButtonRow(
            children: [
              if (branch.pin case final pin?) DirectionsButton(pin),
              if (page.doctor.online && phone != null) CallButton(phone),
            ],
          ),
        ],
      ),
    );
  }
}
