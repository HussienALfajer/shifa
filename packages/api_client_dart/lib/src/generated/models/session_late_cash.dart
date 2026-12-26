// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'session_late_cash.g.dart';

@JsonSerializable()
class SessionLateCash {
  const SessionLateCash({required this.given, required this.taken});

  factory SessionLateCash.fromJson(Map<String, Object?> json) =>
      _$SessionLateCashFromJson(json);

  final Money given;
  final Money taken;

  Map<String, Object?> toJson() => _$SessionLateCashToJson(this);
}
