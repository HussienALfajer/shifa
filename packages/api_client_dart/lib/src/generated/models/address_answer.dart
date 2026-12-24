// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'address_problem.dart';

part 'address_answer.g.dart';

@JsonSerializable()
class AddressAnswer {
  const AddressAnswer({
    required this.address,
    required this.free,
    required this.reason,
  });

  factory AddressAnswer.fromJson(Map<String, Object?> json) =>
      _$AddressAnswerFromJson(json);

  final String address;
  final bool free;
  @JsonKey(includeIfNull: true)
  final AddressProblem? reason;

  Map<String, Object?> toJson() => _$AddressAnswerToJson(this);
}
