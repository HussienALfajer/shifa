// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum ReadyGroup {
  @JsonValue('fillings')
  fillings('fillings'),
  @JsonValue('roots')
  roots('roots'),
  @JsonValue('crowns')
  crowns('crowns'),
  @JsonValue('dentures')
  dentures('dentures'),
  @JsonValue('cosmetic')
  cosmetic('cosmetic'),
  @JsonValue('surgery')
  surgery('surgery'),
  @JsonValue('implants')
  implants('implants'),
  @JsonValue('gums')
  gums('gums'),
  @JsonValue('children')
  children('children'),
  @JsonValue('orthodontics')
  orthodontics('orthodontics'),
  @JsonValue('xray')
  xray('xray'),
  @JsonValue('other')
  other('other');

  const ReadyGroup(this.json);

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
