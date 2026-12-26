// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'home_billing.g.dart';

@JsonSerializable()
class HomeBilling {
  const HomeBilling({required this.openSessions, required this.unpaidToday});

  factory HomeBilling.fromJson(Map<String, Object?> json) =>
      _$HomeBillingFromJson(json);

  final int openSessions;
  final int unpaidToday;

  Map<String, Object?> toJson() => _$HomeBillingToJson(this);
}
