import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/appointments.dart';
import 'package:patient_app/src/app/booking.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/screens/family/family_words.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/sheets.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// One person of the family: their clinics, whether their file is open, and
/// the way out.
class PersonScreen extends ConsumerStatefulWidget {
  /// The person [personId].
  const new({required this.personId, super.key});

  /// Whose screen.
  final String personId;

  @override
  ConsumerState<PersonScreen> createState() => _PersonScreenState();
}

class _PersonScreenState extends ConsumerState<PersonScreen> with Pressing {
  Future<void> _unlink(FamilyPerson person, ClinicLink link) async {
    final words = context.words;
    final yes = await confirmSheet(
      context,
      title: words.patientAppUnlinkTitle(clinic: link.clinicName),
      body: [
        Say(
          words.patientAppUnlinkText(
            who: words.who(person),
            name: person.name.given,
          ),
        ),
      ],
      confirm: words.patientAppUnlink,
    );
    if (!yes || !mounted) return;
    await press(name: link.id, () async {
      await ref.read(familyRepositoryProvider).endLink(link.id);
      await ref.read(familyProvider.notifier).refresh();
    });
  }

  Future<void> _remove(FamilyPerson person) async {
    final words = context.words;
    final sex = words.sexOf(person);
    final navigator = Navigator.of(context);
    final router = GoRouter.of(context);
    // Which one, when it is one: the patient decides about that.
    final one = person.appointments == 1
        ? ref
              .read(appointmentsProvider)
              .value
              ?.coming
              .where((item) => item.personId == person.id)
              .firstOrNull
        : null;
    final now = ref.read(nowProvider)();
    final yes = await confirmSheet(
      context,
      title: words.patientAppRemoveTitle(name: person.name.given),
      body: [
        if (person.appointments > 0)
          ShifaNotice(
            tone: ShifaStatusTone.warning,
            glyph: ShifaGlyphs.calendar,
            title: one == null
                ? words.patientAppRemoveAppointments(
                    name: person.name.given,
                    count: person.appointments,
                  )
                : words.patientAppRemoveAppointment(
                    name: person.name.given,
                    when: words.at(one.startsAt, now),
                  ),
            text: person.appointments == 1
                ? words.patientAppRemoveAppointmentText
                : words.patientAppRemoveAppointmentsText,
          ),
        Say.quiet(words.patientAppRemoveText(sex: sex)),
      ],
      confirm: words.patientAppRemoveConfirm(sex: sex),
      others: [
        if (person.appointments > 0)
          MainButton.second(
            one == null
                ? words.patientAppRemoveOpenAppointments
                : words.patientAppOpenAppointment,
            () {
              navigator.pop(false);
              router.go(
                one == null ? Routes.appointments : Routes.appointment(one.id),
              );
            },
          ),
      ],
    );
    if (!yes || !mounted) return;
    final done = await press(name: 'remove', () async {
      await ref.read(familyRepositoryProvider).remove(person.id);
      await ref.read(familyProvider.notifier).refresh();
    });
    if (done && mounted) goBack(context, fallback: Routes.family);
  }

  @override
  Widget build(BuildContext context) {
    final loaded = ref.watch(familyProvider);
    final notifier = ref.read(familyProvider.notifier);
    return LoadedPage<Family>(
      title: context.words.patientAppFamilyTitle,
      fallback: Routes.family,
      loaded: loaded,
      onRetry: notifier.refresh,
      builder: (context, family) {
        final person = family.person(widget.personId);
        if (person == null) return const _Gone();
        return _page(person, loaded.savedAt);
      },
    );
  }

  Widget _page(FamilyPerson person, DateTime? savedAt) {
    final words = context.words;
    final now = ref.watch(nowProvider)();
    final sex = words.sexOf(person);
    return AppPage(
      title: person.name.full,
      fallback: Routes.family,
      children: [
        _Head(person, now: now),
        ..._notices(person, now),
        if (person.links.isNotEmpty)
          Stacked(
            children: [
              Say.heading(
                words.patientAppPersonClinics(who: words.who(person)),
              ),
              ShifaRowList(
                rows: [for (final link in person.links) _clinic(person, link)],
              ),
            ],
          ),
        ShifaRowList(
          rows: [
            ShifaRow(
              title: words.patientAppPersonHealth(who: words.who(person)),
              leading: const ShifaIconBox(ShifaGlyphs.drop),
              onPressed: () => context.push(Routes.health(person.id)),
            ),
            ShifaRow(
              title: words.patientAppPersonEdit(who: words.who(person)),
              leading: const ShifaIconBox(ShifaGlyphs.pencil),
              onPressed: () => context.push(Routes.personEdit(person.id)),
            ),
          ],
        ),
        if (!person.isHolder)
          MainButton.light(
            words.patientAppPersonRemove(sex: sex),
            () => _remove(person),
            busy: pressed == 'remove',
          ),
      ],
    );
  }

  ShifaRow _clinic(FamilyPerson person, ClinicLink link) {
    final words = context.words;
    return ShifaRow(
      title: link.clinicName,
      subtitle: link.file == FileAccess.open
          ? words.patientAppLinkFile
          : words.patientAppLinkAppointments,
      detail: words.patientAppLinkSince(
        date: ltr(dateText(clinicTime(link.since))),
      ),
      leading: const ShifaIconBox(ShifaGlyphs.buildings),
      chevron: false,
      end: ShifaButton(
        label: words.patientAppUnlinkShort,
        variant: ShifaButtonVariant.ghost,
        loading: pressed == link.id,
        onPressed: () => _unlink(person, link),
      ),
    );
  }

  List<Widget> _notices(FamilyPerson person, DateTime now) {
    final words = context.words;
    final sex = words.sexOf(person);
    final name = person.name.given;
    void ask() => context.push(Routes.consent(person.id));
    if (person.turns18On case final day?) {
      return [
        ShifaNotice(
          tone: ShifaStatusTone.info,
          glyph: ShifaGlyphs.calendar,
          title: words.patientAppSoonAdultTitle(
            sex: sex,
            name: name,
            age: words.patientAppAge(count: 18),
            date: ltr(dateText(day)),
          ),
          text: words.patientAppSoonAdultText(sex: sex),
        ),
        MainButton.second(
          words.patientAppSoonAdultHow(sex: sex, name: name),
          ask,
        ),
      ];
    }
    if (person.otherAdult && !person.hasOpenFile && person.links.isNotEmpty) {
      final grown = person.relation == Relation.child && person.age(now) < 19;
      return [
        ShifaNotice(
          tone: ShifaStatusTone.info,
          glyph: ShifaGlyphs.lock,
          title: words.patientAppFileClosedTitle(sex: sex),
          text: grown
              ? words.patientAppFileClosedGrown(
                  sex: sex,
                  name: name,
                  age: words.patientAppAge(count: 18),
                )
              : words.patientAppFileClosedText(sex: sex),
        ),
        MainButton(words.patientAppAskConsent(sex: sex), ask),
      ];
    }
    if (person.links.isNotEmpty) return const [];
    return [
      ShifaNotice(
        tone: ShifaStatusTone.info,
        glyph: ShifaGlyphs.info,
        title: words.patientAppFamilyNoFile,
        text: words.patientAppNoFileText(who: words.who(person)),
      ),
      Stacked(
        gap: context.shifa.spacing.space2,
        children: [
          MainButton(words.patientAppBookFor(who: words.who(person)), () {
            ref.read(bookForProvider.notifier).person(person.id);
            context.go(Routes.search);
          }),
          MainButton.second(
            words.patientAppFindFile(who: words.who(person)),
            () => context.push(Routes.charts),
          ),
          if (person.otherAdult)
            MainButton.light(words.patientAppAskConsent(sex: sex), ask),
        ],
      ),
    ];
  }
}

class _Head extends StatelessWidget {
  const new(this.person, {required this.now});

  final FamilyPerson person;
  final DateTime now;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final born = words.born(person);
    return ShifaCard(
      child: Row(
        spacing: context.shifa.spacing.space3,
        children: [
          ShifaAvatar(
            name: person.name.full,
            size: ShifaAvatarSize.lg,
            decorative: true,
          ),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Say.strong(words.ageFirst(person, now)),
                if (born != null) Say.quiet(born),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Removed meanwhile, from this phone or another.
class _Gone extends StatelessWidget {
  const new();

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    return AppPage(
      title: words.patientAppFamilyTitle,
      fallback: Routes.family,
      children: [
        ShifaEmptyState(
          glyph: ShifaGlyphs.people,
          title: words.patientAppPersonGone,
          text: words.patientAppPersonGoneText,
          action: ShifaButton(
            label: words.patientAppBackToFamily,
            onPressed: () => context.go(Routes.family),
          ),
        ),
      ],
    );
  }
}
