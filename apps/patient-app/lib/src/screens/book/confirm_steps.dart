import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/booking.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/file_lock.dart';
import 'package:patient_app/src/app/phone_lock.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/booking/booking_repository.dart';
import 'package:patient_app/src/screens/book/book_parts.dart';
import 'package:patient_app/src/screens/doctor/doctor_parts.dart';
import 'package:patient_app/src/screens/doctor/doctor_words.dart';
import 'package:patient_app/src/screens/family/family_words.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// 3. Without an account: what was chosen waits for the sign-in.
class SignInStepOfBooking extends ConsumerWidget {
  /// The third step of a guest.
  const new({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    return BookPage(
      step: 3,
      held: true,
      foot: [
        MainButton(words.patientAppSignInWithPhone, () async {
          final router = GoRouter.of(context);
          await ref.read(bookingProvider.notifier).toSignIn();
          unawaited(router.push(Routes.startPrivacy));
        }),
      ],
      children: [const BookSummary(), Say(words.patientAppBookSignIn)],
    );
  }
}

/// 3. For whom.
class WhoStep extends ConsumerStatefulWidget {
  /// The third step.
  const new({super.key});

  @override
  ConsumerState<WhoStep> createState() => _WhoStepState();
}

class _WhoStepState extends ConsumerState<WhoStep> with Pressing {
  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final state = ref.watch(bookingProvider);
    final booking = ref.read(bookingProvider.notifier);
    final loaded = ref.watch(familyProvider);
    final family = loaded.value;
    final now = ref.read(nowProvider)();
    // Alone in the account: nobody to choose between.
    final only = family != null && family.people.length == 1
        ? family.people.single.id
        : null;
    final chosen = family?.person(state.personId ?? '')?.id ?? only;
    return BookPage(
      step: 3,
      held: true,
      foot: [
        MainButton(
          words.patientAppContinue,
          chosen == null
              ? null
              : () {
                  booking.choosePerson(chosen);
                  unawaited(press(booking.personChosen));
                },
          busy: busy,
        ),
      ],
      children: [
        const BookSummary(),
        if (family == null)
          if (loaded.failed)
            FailedNotice(
              error: loaded.error!,
              onRetry: ref.read(familyProvider.notifier).refresh,
            )
          else
            const Shapes(count: 2)
        else
          Stacked(
            children: [
              Say.heading(words.patientAppWhoTitle),
              for (final person in family.people)
                ShifaOption(
                  title: person.name.given,
                  detail: person.isHolder
                      ? words.relation(person)
                      : words.patientAppAge(count: person.age(now)),
                  leading: ShifaAvatar(
                    name: person.name.full,
                    decorative: true,
                  ),
                  selected: person.id == chosen,
                  onSelected: () => booking.choosePerson(person.id),
                ),
              if (!family.full)
                ButtonRow(
                  children: [
                    ShifaButton(
                      label: words.patientAppFamilyAdd,
                      variant: ShifaButtonVariant.ghost,
                      icon: const ShifaGlyph(ShifaGlyphs.add),
                      onPressed: () =>
                          unawaited(context.push(Routes.familyAdd)),
                    ),
                  ],
                ),
            ],
          ),
      ],
    );
  }
}

/// 4. What is about to be booked, in full.
class ReviewStep extends ConsumerStatefulWidget {
  /// The last step.
  const new({super.key});

  @override
  ConsumerState<ReviewStep> createState() => _ReviewStepState();
}

class _ReviewStepState extends ConsumerState<ReviewStep> with Pressing {
  /// From when on the end is told of in words.
  static const _soon = Duration(minutes: 1);

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final state = ref.watch(bookingProvider);
    final booking = ref.read(bookingProvider.notifier);
    final review = state.review!;
    final left = holdLeft(state, ref.read(nowProvider)());
    final soon = left != null && left <= _soon;
    final stop = state.stop;
    final byNumber = state.pick?.isNumber ?? false;
    final failed = stop is FailedStop;
    final phone = clinicPhoneOf(state);
    return BookPage(
      step: 4,
      held: !soon,
      foot: [
        MainButton(
          failed
              ? words.patientAppRetry
              : byNumber
              ? words.patientAppBookNumberConfirm
              : words.patientAppBookConfirm,
          () => press(booking.confirm),
          busy: pressed == 'main',
        ),
        if (soon && (state.hold?.extendable ?? false))
          MainButton.second(
            words.patientAppMoreTime,
            busy ? null : () => press(booking.extend, name: 'more'),
            busy: pressed == 'more',
          ),
        if (failed && !stop.unsent && phone != null)
          MainButton.light(
            words.patientAppCallClinic,
            () => dial(ref, phone),
            glyph: ShifaGlyphs.phone,
          ),
      ],
      children: [
        if (soon && !failed)
          ShifaNotice(
            tone: ShifaStatusTone.warning,
            glyph: ShifaGlyphs.clock,
            title: words.patientAppSoonTitle(count: left.inSeconds),
            text: words.patientAppSoonText,
          ),
        const BookSummary(),
        if (failed) _Failed(stop),
        if (!failed) _Facts(review, byNumber: byNumber),
      ],
    );
  }
}

class _Failed extends StatelessWidget {
  const new(this.stop);

  final FailedStop stop;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    if (stop.unsent) return Say(words.patientAppBookOfflineText);
    return ShifaNotice(
      tone: ShifaStatusTone.danger,
      title: stop.unknown
          ? words.patientAppBookUnknownTitle
          : words.patientAppBookFailedTitle,
      text: stop.unknown
          ? words.patientAppBookUnknownText
          : words.patientAppBookFailedText,
    );
  }
}

class _Facts extends ConsumerWidget {
  const new(this.review, {required this.byNumber});

  final BookingReview review;
  final bool byNumber;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final now = ref.read(nowProvider)();
    final person = Whom(ref, ref.watch(bookingProvider)).person;
    final arrive = review.arriveBefore;
    return ShifaFacts(
      facts: [
        ShifaFact(ShifaGlyphs.person, review.fullName, switch (person) {
          null => null,
          final person when person.isHolder => words.relation(person),
          final person => words.patientAppAge(count: person.age(now)),
        }),
        ShifaFact(
          ShifaGlyphs.banknote,
          words.feeLine(review.fee),
          review.fee.known && review.fee.minor != 0
              ? words.patientAppFeePaidThere
              : null,
        ),
        if (arrive != null)
          ShifaFact(
            ShifaGlyphs.clock,
            words.patientAppReviewArrive(count: arrive.inMinutes),
          ),
        if (review.bring case final bring?)
          ShifaFact(ShifaGlyphs.document, words.patientAppBring(what: bring)),
        if (byNumber)
          ShifaFact(ShifaGlyphs.calendar, words.patientAppReviewNumberChange)
        else if (review.changeUntil case final until?)
          ShifaFact(
            ShifaGlyphs.calendar,
            words.patientAppReviewChange(when: words.until(until, now)),
            words.patientAppReviewChangeText,
          ),
        if (review.needsApproval)
          ShifaFact(
            ShifaGlyphs.hourglass,
            words.patientAppReviewApproval,
            switch (review.decideBy) {
              null => null,
              final by => words.patientAppReviewApprovalText(
                when: words.until(by, now),
              ),
            },
          ),
      ],
    );
  }
}

/// «تشارك العيادة ما كتبته عن صحة سلمى؟», once for a person and a clinic.
class ShareStep extends ConsumerStatefulWidget {
  /// Before the first booking there.
  const new({super.key});

  @override
  ConsumerState<ShareStep> createState() => _ShareStepState();
}

class _ShareStepState extends ConsumerState<ShareStep> with Pressing {
  Future<void> _unlock() async {
    final lock = ref.read(phoneLockProvider);
    if (!await lock.unlock(context.words.patientAppLockProve)) return;
    if (mounted) ref.read(fileLockProvider.notifier).unlock();
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final state = ref.watch(bookingProvider);
    final booking = ref.read(bookingProvider.notifier);
    final whom = Whom(ref, state);
    final said = state.said!;
    String items(List<String> said) =>
        said.isEmpty ? words.patientAppShareNothing : said.join('، ');
    // Health answers stand behind the lock of «ملفي» here too (criterion 42);
    // the question itself does not need them.
    final closed =
        (ref.watch(fileLockSettingProvider) ?? true) &&
        ref.watch(fileLockProvider);
    void go(String name, {required bool share}) => unawaited(
      press(name: name, () => booking.confirmSharing(share: share)),
    );
    return BookPage(
      held: true,
      foot: [
        MainButton(
          words.patientAppShareYes,
          busy ? null : () => go('yes', share: true),
          busy: pressed == 'yes',
        ),
        MainButton.second(
          words.patientAppShareNo,
          busy ? null : () => go('no', share: false),
          busy: pressed == 'no',
        ),
      ],
      children: [
        if (state.stop case final FailedStop stop) _Failed(stop),
        Say.heading(words.patientAppShareTitle(who: whom.key, name: whom.name)),
        Say(words.patientAppShareAsk(who: whom.key, name: whom.name)),
        if (closed) ...[
          Say.quiet(words.patientAppShareLocked),
          MainButton.light(words.patientAppShareShow, _unlock),
        ] else
          ShifaCard(
            child: ShifaFacts(
              facts: [
                if (said.allergies case final said?)
                  ShifaFact(
                    ShifaGlyphs.warning,
                    words.patientAppShareAllergies(items: items(said)),
                  ),
                if (said.chronic case final said?)
                  ShifaFact(
                    ShifaGlyphs.stethoscope,
                    words.patientAppShareChronic(items: items(said)),
                  ),
                if (said.medicines case final said?)
                  ShifaFact(
                    ShifaGlyphs.medicines,
                    words.patientAppShareMedicines(items: items(said)),
                  ),
                if (said.blood case final group?)
                  ShifaFact(
                    ShifaGlyphs.drop,
                    words.patientAppShareBlood(group: '\u2066$group\u2069'),
                  ),
              ],
            ),
          ),
        Say.small(words.patientAppShareNote(who: whom.key)),
      ],
    );
  }
}

/// While it is being booked.
class SendingStep extends StatelessWidget {
  /// Between the press and the answer.
  const new({super.key});

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    return AppPage(
      title: words.patientAppBookTitle,
      // It cannot be called off any more; the answer comes in seconds.
      onBack: () {},
      foot: [MainButton(words.patientAppBookConfirm, () {}, busy: true)],
      children: [
        ShifaStepBar(
          step: 4,
          of: 4,
          label: words.patientAppBookStep(step: '4', of: '4'),
        ),
        const BookSummary(),
        Say.quiet(words.patientAppBookSending),
      ],
    );
  }
}
