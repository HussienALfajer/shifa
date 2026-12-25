// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'home_turn.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HomeTurn _$HomeTurnFromJson(Map<String, dynamic> json) => HomeTurn(
  appointment: MyAppointment.fromJson(
    json['appointment'] as Map<String, dynamic>,
  ),
  turn: json['turn'] == null
      ? null
      : MyTurn.fromJson(json['turn'] as Map<String, dynamic>),
);

Map<String, dynamic> _$HomeTurnToJson(HomeTurn instance) => <String, dynamic>{
  'appointment': instance.appointment,
  'turn': instance.turn,
};
