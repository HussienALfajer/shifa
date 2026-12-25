import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/health.dart';
import 'package:patient_app/src/app/messages.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/health/person_health.dart';
import 'package:patient_app/src/screens/file/health_page.dart';
import 'package:patient_app/src/screens/file/health_words.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// One question of «معلوماتي الصحية»: allergies, chronic illness, medicines
/// or the blood group.
class HealthTopicScreen extends StatelessWidget {
  /// The question [topic] about the person [personId].
  const new({required this.personId, required this.topic, super.key});

  /// Whose health.
  final String personId;

  /// Which question.
  final HealthTopic topic;

  @override
  Widget build(BuildContext context) => HealthPage(
    personId: personId,
    title: context.words.healthTopic(topic),
    fallback: Routes.health(personId),
    builder: (_, now) => _Topic(topic: topic, now: now),
  );
}

class _Topic extends ConsumerStatefulWidget {
  const new({required this.topic, required this.now});

  final HealthTopic topic;
  final HealthNow now;

  @override
  ConsumerState<_Topic> createState() => _TopicState();
}

class _TopicState extends ConsumerState<_Topic> with Pressing {
  final _typed = TextEditingController();

  /// As it was when the question was opened: a copy that arrives meanwhile
  /// does not change what is being answered.
  late HealthSay? _say = widget.now.health.answers[widget.topic]?.say;
  late final List<String> _items = [
    ...?widget.now.health.answers[widget.topic]?.items,
  ];
  late String? _blood = widget.now.health.blood;
  bool _missing = false;

  bool get _ofBlood => widget.topic == HealthTopic.blood;

  @override
  void dispose() {
    _typed.dispose();
    super.dispose();
  }

  /// Puts what is typed among the items.
  void _add() {
    // Marks that cannot be seen come along when a text is pasted; the server
    // takes none.
    var item = _typed.text
        .replaceAll(RegExp(r'\p{Cf}', unicode: true), '')
        .replaceAll(RegExp(r'\s+'), ' ')
        .trim();
    if (item.isEmpty) return;
    // Counted as the server does, and never cut inside a letter.
    while (item.length > healthItemMax) {
      item = item.characters.skipLast(1).toString();
    }
    setState(() {
      if (!_items.contains(item) && _items.length < healthItemsMax) {
        _items.add(item);
      }
      _missing = false;
      _typed.clear();
    });
  }

  HealthChange? get _change {
    if (_ofBlood) return _blood == null ? null : HealthChange.ofBlood(_blood!);
    return switch (_say) {
      null => null,
      HealthSay.items => HealthChange(
        widget.topic,
        HealthAnswer(HealthSay.items, [..._items]),
      ),
      final say => HealthChange(widget.topic, HealthAnswer(say)),
    };
  }

  Future<void> _save() async {
    // Typed and not added yet: it was meant.
    if (_say == HealthSay.items) _add();
    if (_say == HealthSay.items && _items.isEmpty) {
      setState(() => _missing = true);
      return;
    }
    final change = _change;
    if (change == null) return;
    if (widget.now.health.has(change)) {
      return goBack(context, fallback: Routes.health(widget.now.person.id));
    }
    final words = context.words;
    final notifier = ref.read(healthProvider(widget.now.person.id).notifier);
    var sent = false;
    final done = await press(() async => sent = await notifier.save(change));
    if (!done || !mounted) return;
    final clinics = [
      for (final clinic in widget.now.health.clinics)
        if (clinic.sees) clinic.name,
    ];
    ref
        .read(messageProvider.notifier)
        .say(
          Message(
            !sent
                ? words.patientFileHealthPending
                : clinics.isEmpty
                ? words.patientFileSaved
                : words.patientFileSavedSent(clinics: clinics.join('، ')),
            tone: sent ? ShifaSnackbarTone.success : ShifaSnackbarTone.neutral,
          ),
        );
    goBack(context, fallback: Routes.health(widget.now.person.id));
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    return AppPage(
      title: words.healthTopic(widget.topic),
      fallback: Routes.health(widget.now.person.id),
      foot: [
        MainButton(
          words.patientFileSave,
          _change == null ? null : () => unawaited(_save()),
          busy: busy,
        ),
      ],
      children: _ofBlood ? _groups(context) : _answers(context),
    );
  }

  List<Widget> _groups(BuildContext context) => [
    Say(context.words.healthQuestion(widget.topic, widget.now.person)),
    Wrap(
      spacing: context.shifa.spacing.space2,
      children: [
        for (final group in bloodGroups)
          ShifaChip(
            label: context.words.bloodGroup(group),
            selected: _blood == group,
            onSelected: (_) => setState(() => _blood = group),
          ),
      ],
    ),
  ];

  List<Widget> _answers(BuildContext context) {
    final words = context.words;
    return [
      Say(words.healthQuestion(widget.topic, widget.now.person)),
      Stacked(
        gap: context.shifa.spacing.space2,
        children: [
          for (final (say, label) in [
            (HealthSay.items, words.patientFileHealthYes),
            (HealthSay.none, words.patientFileHealthNone),
            (HealthSay.unknown, words.patientFileHealthUnknown),
          ])
            ShifaOption(
              title: label,
              selected: _say == say,
              onSelected: () => setState(() {
                _say = say;
                _missing = false;
              }),
            ),
        ],
      ),
      if (_say == HealthSay.items) _list(context),
      Say.small(words.patientFileHealthDifference),
    ];
  }

  Widget _list(BuildContext context) {
    final words = context.words;
    final (add, example) = words.healthAdd(widget.topic);
    final full = _items.length >= healthItemsMax;
    return Stacked(
      children: [
        if (_items.isNotEmpty)
          Wrap(
            spacing: context.shifa.spacing.space2,
            children: [
              for (final item in _items)
                ShifaChip.removable(
                  label: item,
                  removeLabel: words.patientFileRemoveItem(item: item),
                  onRemoved: () => setState(() => _items.remove(item)),
                ),
            ],
          ),
        if (full)
          Say.quiet(words.patientFileHealthFull)
        else ...[
          ShifaTextField(
            label: add,
            controller: _typed,
            placeholder: example,
            error: _missing ? words.patientFileHealthNeedItem : null,
            textInputAction: TextInputAction.done,
            onSubmitted: (_) => _add(),
          ),
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: ShifaButton(label: words.patientFileAdd, onPressed: _add),
          ),
        ],
      ],
    );
  }
}
