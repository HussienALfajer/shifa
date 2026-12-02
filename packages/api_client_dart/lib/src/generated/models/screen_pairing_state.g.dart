// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'screen_pairing_state.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ScreenPairingState _$ScreenPairingStateFromJson(Map<String, dynamic> json) =>
    ScreenPairingState(
      status: $enumDecode(_$ScreenPairingStatusEnumMap, json['status']),
      deviceToken: json['deviceToken'] as String?,
    );

Map<String, dynamic> _$ScreenPairingStateToJson(ScreenPairingState instance) =>
    <String, dynamic>{
      'deviceToken': ?instance.deviceToken,
      'status': instance.status,
    };

const _$ScreenPairingStatusEnumMap = {
  ScreenPairingStatus.pending: 'pending',
  ScreenPairingStatus.paired: 'paired',
  ScreenPairingStatus.expired: 'expired',
};
