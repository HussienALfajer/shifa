// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum DrugForm {
  @JsonValue('tablet')
  tablet('tablet'),
  @JsonValue('chewable')
  chewable('chewable'),
  @JsonValue('effervescent')
  effervescent('effervescent'),
  @JsonValue('capsule')
  capsule('capsule'),
  @JsonValue('syrup')
  syrup('syrup'),
  @JsonValue('suspension')
  suspension('suspension'),
  @JsonValue('oral_drops')
  oralDrops('oral_drops'),
  @JsonValue('sachet')
  sachet('sachet'),
  @JsonValue('lozenge')
  lozenge('lozenge'),
  @JsonValue('mouthwash')
  mouthwash('mouthwash'),
  @JsonValue('oral_gel')
  oralGel('oral_gel'),
  @JsonValue('sublingual')
  sublingual('sublingual'),
  @JsonValue('cream')
  cream('cream'),
  @JsonValue('ointment')
  ointment('ointment'),
  @JsonValue('gel')
  gel('gel'),
  @JsonValue('lotion')
  lotion('lotion'),
  @JsonValue('solution')
  solution('solution'),
  @JsonValue('shampoo')
  shampoo('shampoo'),
  @JsonValue('powder')
  powder('powder'),
  @JsonValue('patch')
  patch('patch'),
  @JsonValue('eye_drops')
  eyeDrops('eye_drops'),
  @JsonValue('eye_ointment')
  eyeOintment('eye_ointment'),
  @JsonValue('ear_drops')
  earDrops('ear_drops'),
  @JsonValue('nasal_drops')
  nasalDrops('nasal_drops'),
  @JsonValue('nasal_spray')
  nasalSpray('nasal_spray'),
  @JsonValue('inhaler')
  inhaler('inhaler'),
  @JsonValue('nebuliser')
  nebuliser('nebuliser'),
  @JsonValue('suppository')
  suppository('suppository'),
  @JsonValue('enema')
  enema('enema'),
  @JsonValue('vaginal_tablet')
  vaginalTablet('vaginal_tablet'),
  @JsonValue('vaginal_cream')
  vaginalCream('vaginal_cream'),
  @JsonValue('injection')
  injection('injection'),
  @JsonValue('other')
  other('other');

  const DrugForm(this.json);

  final String? json;
  String toJson() {
    final value = json;
    if (value == null) {
      throw StateError(
        'Cannot convert enum value with null JSON representation to String. '
        'This usually happens for \$unknown or @JsonValue(null) entries.',
      );
    }
    return value as String;
  }

  @override
  String toString() => json?.toString() ?? super.toString();
}
