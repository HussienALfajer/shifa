// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum DrugRoute {
  @JsonValue('oral')
  oral('oral'),
  @JsonValue('mouth')
  mouth('mouth'),
  @JsonValue('skin')
  skin('skin'),
  @JsonValue('eye')
  eye('eye'),
  @JsonValue('ear')
  ear('ear'),
  @JsonValue('nose')
  nose('nose'),
  @JsonValue('inhaled')
  inhaled('inhaled'),
  @JsonValue('rectal')
  rectal('rectal'),
  @JsonValue('vaginal')
  vaginal('vaginal'),
  @JsonValue('injection')
  injection('injection'),
  @JsonValue('other')
  other('other');

  const DrugRoute(this.json);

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
