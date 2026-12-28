// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum ToothItem {
  @JsonValue('caries')
  caries('caries'),
  @JsonValue('fracture')
  fracture('fracture'),
  @JsonValue('root_remnant')
  rootRemnant('root_remnant'),
  @JsonValue('periapical_lesion')
  periapicalLesion('periapical_lesion'),
  @JsonValue('mobility')
  mobility('mobility'),
  @JsonValue('impacted')
  impacted('impacted'),
  @JsonValue('partly_erupted')
  partlyErupted('partly_erupted'),
  @JsonValue('watch')
  watch('watch'),
  @JsonValue('missing')
  missing('missing'),
  @JsonValue('extracted')
  extracted('extracted'),
  @JsonValue('filling')
  filling('filling'),
  @JsonValue('crown')
  crown('crown'),
  @JsonValue('steel_crown')
  steelCrown('steel_crown'),
  @JsonValue('veneer')
  veneer('veneer'),
  @JsonValue('root_canal')
  rootCanal('root_canal'),
  @JsonValue('post_core')
  postCore('post_core'),
  @JsonValue('implant')
  implant('implant'),
  @JsonValue('bridge')
  bridge('bridge'),
  @JsonValue('denture')
  denture('denture'),
  @JsonValue('pulpotomy')
  pulpotomy('pulpotomy'),
  @JsonValue('sealant')
  sealant('sealant'),
  @JsonValue('fluoride_varnish')
  fluorideVarnish('fluoride_varnish'),
  @JsonValue('space_maintainer')
  spaceMaintainer('space_maintainer'),
  @JsonValue('scaling')
  scaling('scaling');

  const ToothItem(this.json);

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
