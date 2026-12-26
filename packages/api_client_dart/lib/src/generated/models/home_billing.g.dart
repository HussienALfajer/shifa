// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'home_billing.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HomeBilling _$HomeBillingFromJson(Map<String, dynamic> json) => HomeBilling(
  openSessions: (json['openSessions'] as num).toInt(),
  unpaidToday: (json['unpaidToday'] as num).toInt(),
);

Map<String, dynamic> _$HomeBillingToJson(HomeBilling instance) =>
    <String, dynamic>{
      'openSessions': instance.openSessions,
      'unpaidToday': instance.unpaidToday,
    };
