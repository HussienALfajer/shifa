import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/messages.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/ids.dart';
import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/data/family/family_repository.dart';
import 'package:patient_app/src/screens/family/person_form.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «فرد جديد», or «عدّل بياناتها» of somebody known.
class PersonEditScreen extends ConsumerStatefulWidget {
  /// A new person, or the one with [personId].
  const new({this.personId, super.key});

  /// Whose data is corrected; null for a new person.
  final String? personId;

  @override
  ConsumerState<PersonEditScreen> createState() => _PersonEditScreenState();
}

class _PersonEditScreenState extends ConsumerState<PersonEditScreen>
    with Pressing {
  PersonForm? _form;

  /// Pressed twice, or sent again after a lost answer, it is one person.
  final String _commandId = newId();

  @override
  void dispose() {
    _form?.dispose();
    super.dispose();
  }

  Future<void> _save(FamilyPerson? person, PersonForm form) async {
    final draft = form.read(clinicTime(ref.read(nowProvider)()));
    if (draft == null) return;
    final done = await press(
      () => _send(person, draft),
      onError: (error) => _said(error, form),
    );
    if (done && mounted) goBack(context, fallback: Routes.family);
  }

  Future<void> _send(FamilyPerson? person, PersonDraft draft) async {
    final repository = ref.read(familyRepositoryProvider);
    if (person == null) {
      await repository.add(draft, commandId: _commandId);
    } else if (person.isHolder) {
      await repository.saveSelf(draft, version: person.version);
    } else {
      await repository.change(person, draft);
    }
    await ref.read(familyProvider.notifier).refresh();
  }

  bool _said(AppError error, PersonForm form) {
    if (isRefused(error, 'validation_failed')) {
      setState(() => form.wrongName = true);
      return true;
    }
    if (isRefused(error, 'stale')) {
      // The newer data comes; what is typed stays to be sent again.
      ref.read(familyProvider.notifier).refresh().ignore();
      return false;
    }
    if (!isRefused(error, 'family_full')) return false;
    final limit = ref.read(familyProvider).value?.limit ?? 0;
    ref
        .read(messageProvider.notifier)
        .say(
          Message(
            context.words.patientAppFamilyFull(count: limit),
            tone: ShifaSnackbarTone.error,
          ),
        );
    return true;
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final id = widget.personId;
    final person = ref.watch(familyProvider).value?.person(id);
    if (id != null && person == null) {
      return AppPage(
        title: words.patientAppEditTitle,
        fallback: Routes.family,
        children: const [ShifaSkeletonCard()],
      );
    }
    final form = _form ??= PersonForm(person);
    final adding = person == null;
    return AppPage(
      title: adding ? words.patientAppAddTitle : words.patientAppEditTitle,
      fallback: Routes.family,
      foot: [
        MainButton(
          adding ? words.patientAppAdd : words.patientAppSave,
          () => _save(person, form),
          busy: busy,
        ),
      ],
      children: [
        PersonFields(form, withRelation: !(person?.isHolder ?? false)),
        if (adding)
          Say.small(words.patientAppAddNoChart)
        else if (person.links.isNotEmpty)
          Say.small(words.patientAppEditCloses),
        if (adding)
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: ShifaButton(
              label: words.patientAppFindChart,
              variant: ShifaButtonVariant.ghost,
              onPressed: () => context.push(Routes.charts),
            ),
          ),
      ],
    );
  }
}
