// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'my_appointment.dart';
import 'my_turn.dart';

part 'home_turn.g.dart';

@JsonSerializable()
class HomeTurn {
  const HomeTurn({required this.appointment, required this.turn});

  factory HomeTurn.fromJson(Map<String, Object?> json) =>
      _$HomeTurnFromJson(json);

  final MyAppointment appointment;
  @JsonKey(includeIfNull: true)
  final MyTurn? turn;

  Map<String, Object?> toJson() => _$HomeTurnToJson(this);
}
