import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/appointments.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/screens/appointments/visit_card.dart';
import 'package:patient_app/src/screens/family/family_words.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «موافقة أحمد»: the two ways another adult opens their file.
class ConsentScreen extends ConsumerWidget {
  /// Of the person [personId].
  const new({required this.personId, super.key});

  /// Whose file.
  final String personId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final person = ref.watch(familyProvider).value?.person(personId);
    if (person == null) return const _NoPerson();
    final sex = words.sexOf(person);
    return AppPage(
      title: words.patientAppConsentTitle(name: person.name.given),
      fallback: Routes.person(personId),
      children: [
        Say(words.patientAppConsentIntro(sex: sex)),
        ShifaRowList(
          rows: [
            ShifaRow(
              title: words.patientAppConsentAtClinic,
              subtitle: words.patientAppConsentAtClinicText(sex: sex),
              leading: const ShifaIconBox(ShifaGlyphs.buildings),
              onPressed: () => context.push(Routes.consentAtClinic(personId)),
            ),
            ShifaRow(
              title: words.patientAppConsentByPhone(sex: sex),
              subtitle: words.patientAppConsentByPhoneText(sex: sex),
              leading: const ShifaIconBox(ShifaGlyphs.device),
              onPressed: () => context.push(Routes.consentCode(personId)),
            ),
          ],
        ),
        Say.small(words.patientAppConsentEnds(sex: sex)),
      ],
    );
  }
}

/// «بانتظار موافقته في الاستقبال».
class ConsentAtClinicScreen extends ConsumerWidget {
  /// Of the person [personId].
  const new({required this.personId, super.key});

  /// Whose file.
  final String personId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final family = ref.watch(familyProvider).value;
    final person = family?.person(personId);
    if (person == null) return const _NoPerson();
    final sex = words.sexOf(person);
    final next = ref
        .watch(appointmentsProvider)
        .value
        ?.coming
        .where((item) => item.personId == personId)
        .firstOrNull;
    return AppPage(
      title: person.name.full,
      fallback: Routes.person(personId),
      children: [
        ShifaNotice(
          tone: ShifaStatusTone.warning,
          glyph: ShifaGlyphs.clock,
          title: words.patientAppConsentWaitsTitle(sex: sex),
          text: words.patientAppConsentWaitsText(
            sex: sex,
            holder: family?.holder?.name.given ?? '',
          ),
        ),
        // The visit where they can say it.
        if (next != null) VisitCard(next),
        MainButton.light(
          words.patientAppConsentOtherWay,
          () => goBack(context, fallback: Routes.consent(personId)),
        ),
      ],
    );
  }
}

/// «رمز من هاتف أحمد», and the file open once it is right.
class ConsentCodeScreen extends ConsumerStatefulWidget {
  /// Of the person [personId].
  const new({required this.personId, super.key});

  /// Whose file.
  final String personId;

  @override
  ConsumerState<ConsentCodeScreen> createState() => _ConsentCodeScreenState();
}

class _ConsentCodeScreenState extends ConsumerState<ConsentCodeScreen>
    with Pressing {
  static const _length = 6;

  final _code = TextEditingController();
  bool _wrong = false;
  bool _opened = false;

  @override
  void initState() {
    super.initState();
    _code.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  Future<void> _open() => press(
    () async {
      await ref
          .read(familyRepositoryProvider)
          .typeConsentCode(widget.personId, _code.text);
      await ref.read(familyProvider.notifier).refresh();
      _opened = true;
    },
    onError: (error) {
      if (!isRefused(error, 'code_invalid')) return false;
      _wrong = true;
      return true;
    },
  );

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final person = ref.watch(familyProvider).value?.person(widget.personId);
    if (person == null) return const _NoPerson();
    final sex = words.sexOf(person);
    final name = person.name.given;
    if (_opened) return _Opened(person, now: ref.read(nowProvider)());
    return AppPage(
      title: words.patientAppConsentCodeTitle(name: name),
      fallback: Routes.consent(widget.personId),
      foot: [
        if (_wrong)
          MainButton(words.patientAppConsentCodeClear, () {
            _code.clear();
            setState(() => _wrong = false);
          })
        else
          MainButton(
            words.patientAppConsentCodeOpen,
            _code.text.length == _length ? _open : null,
            busy: busy,
          ),
      ],
      children: [
        if (!_wrong) Say(words.patientAppConsentCodeHow(sex: sex, name: name)),
        ShifaCodeField(
          controller: _code,
          label: words.patientAppCodeLabel,
          enabled: !busy && !_wrong,
          onCompleted: (_) {},
        ),
        if (_wrong)
          ShifaNotice(
            tone: ShifaStatusTone.danger,
            glyph: ShifaGlyphs.error,
            title: words.patientAppConsentCodeWrong,
            text: words.patientAppConsentCodeWrongText(count: 10, name: name),
          ),
      ],
    );
  }
}

class _Opened extends StatelessWidget {
  const new(this.person, {required this.now});

  final FamilyPerson person;
  final DateTime now;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    void done() => context.go(Routes.family);
    return AppPage(
      centred: true,
      onBack: done,
      foot: [
        MainButton(
          words.patientAppOpenFile(who: words.who(person)),
          () => context.go(Routes.file),
        ),
        MainButton.light(words.patientAppDone, done),
      ],
      children: [
        OneThing(
          glyph: ShifaGlyphs.check,
          title: words.patientAppConsentOpened(name: person.name.given),
          lines: [
            words.patientAppConsentOpenedText(
              sex: words.sexOf(person),
              date: ltr(dateText(clinicTime(now))),
            ),
          ],
        ),
      ],
    );
  }
}

/// The person was removed, or the family is on its way.
class _NoPerson extends StatelessWidget {
  const new();

  @override
  Widget build(BuildContext context) => AppPage(
    title: context.words.patientAppFamilyTitle,
    fallback: Routes.family,
    children: const [ShifaSkeletonCard()],
  );
}
